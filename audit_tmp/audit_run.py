#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
peixun 例行审计脚本 — 诊断区间内低分答题原因，输出修复建议。

用法:
  python3 audit_lowscore.py 2026-08-09 2026-08-18
  输出: 报告文本(可推送) + 结构化JSON存 /tmp

归类每道低分答题:
  asr_garbled    ASR转写严重错字/乱码（非人员不会）
  wrong_direction 内容方向不符（答成了另一道相似题，多为人员混淆）
  unit_mismatch  reference用英文缩写/特定措辞，语音中文读法匹配失败（可修复）
  incomplete     答案过短/截断（可能漏答或录音未录全）
  genuine_miss   文本正常但确实缺要点（人员真没答全）

修复建议生成:
  检测 reference 中的英文数字单位(kpa/bar/m/s等)与答案中文(千帕/帕)不匹配 → 建议reference双写
"""
import sqlite3, json, re, sys, unicodedata
from collections import defaultdict

import os
DB = os.environ.get('PEIXUN_DB','/Users/hanying/peixun/app/data/quiz.db')
OUT = os.environ.get('PEIXUN_OUT','/tmp/peixun_audit_report.json')

def norm(s):
    if not s: return ''
    s = unicodedata.normalize('NFKC', s).lower()
    return re.sub(r'[\s，。、；;：:（）()\-—\u3000\f]', '', s)

def split_points(ref):
    pts = re.split(r'[；;\n。]', ref or '')
    out = []
    for p in pts:
        p = re.sub(r'^\s*(?:\d+[\.、．:：]|[①②③④⑤⑥⑦⑧⑨⑩])\s*', '', p)
        p = p.replace('【','').replace('】','')
        if p.strip(): out.append(p.strip())
    return out

def classify(qref, kw, answer, score, qtext):
    """返回 (归类, 命中数/总点数, 详情)"""
    ans_n = norm(answer)
    if not ans_n or len(ans_n) < 8:
        return ('incomplete', 0, 0, '答案过短/为空')
    pts = split_points(qref)
    hit = 0
    for p in pts:
        words = re.findall(r'[a-z0-9]+|[\u4e00-\u9fff]{2,}', p)
        if any(w in ans_n for w in words if len(w) >= 2):
            hit += 1
    # 方向判断: 答案里出现"停放/缓解/清客"但题目是"制动不缓解截断塞门"类
    if any(k in answer for k in ['停放缓解','停放制动','远程缓解']) and any(k in qref for k in ['塞门','截断','EP2002']):
        return ('wrong_direction', hit, len(pts), '疑似答成"停放制动不缓解"流程(题23混淆)')
    # 单位不匹配: reference含英文字母单位, 答案含中文单位
    en_units = re.findall(r'\d+(?:\.\d+)?\s*(kpa|kpa|bar|m|km/h|s)\b', qref.lower())
    cn_in_ans = any(u in answer for u in ['千帕','帕','千米'])
    if en_units and cn_in_ans and hit < len(pts):
        return ('unit_mismatch', hit, len(pts), f'reference用英文单位({set(en_units)})，语音识别为中文(千帕/帕)')
    # ASR错字: 常见同音错乱
    garble = sum(1 for k in ['古道','车展','股道→古道','打笼','打炉','国道','堵道'] if k in answer)
    if garble >= 2 or (len(set(answer)) < 8 and len(answer) > 30):
        return ('asr_garbled', hit, len(pts), 'ASR转写严重错字')
    if hit / max(len(pts),1) < 0.5:
        return ('genuine_miss', hit, len(pts), f'仅命中{hit}/{len(pts)}，其余要点未答')
    return ('genuine_miss', hit, len(pts), f'命中{hit}/{len(pts)}，有细节遗漏')

def main():
    start, end = sys.argv[1], sys.argv[2]
    db = sqlite3.connect(DB); db.row_factory = sqlite3.Row
    rows = [dict(r) for r in db.execute("""
        SELECT a.question_id, a.staff_name, a.score, a.answer_text, a.created_at, a.score_method,
               s.cycle_id, q.text qtext, q.reference, q.keywords
        FROM answers a
        JOIN sessions s ON s.id=a.session_id
        JOIN questions q ON q.id=a.question_id
        WHERE a.created_at BETWEEN ? AND ? AND a.staff_id!='3743' AND (a.score IS NULL OR a.score<60)
        ORDER BY a.question_id, a.created_at
    """, (f'{start} 00:00:00', f'{end} 23:59:59'))]

    cats = defaultdict(list)
    qstat = defaultdict(lambda: {'total':0,'low':0,'cats':defaultdict(int)})
    fixes = []

    for r in rows:
        cat, hit, tot, detail = classify(r['reference'], r['keywords'], r['answer_text'], r['score'], r['qtext'])
        entry = {**r, 'cat': cat, 'hit': hit, 'total': tot, 'detail': detail}
        cats[cat].append(entry)
        qstat[r['question_id']]['total'] += 1
        qstat[r['question_id']]['low'] += 1
        qstat[r['question_id']]['cats'][cat] += 1
        # 生成修复建议: 单位不匹配
        if cat == 'unit_mismatch':
            en = re.findall(r'\d+(?:\.\d+)?\s*(kpa|bar)\b', (r['reference'] or '').lower())
            for u in set(en):
                fixes.append({
                    'question_id': r['question_id'],
                    'qtext': (r['qtext'] or '')[:40],
                    'type': 'unit_doublewrite',
                    'suggestion': f'reference的 {u} 与语音"千帕/帕"不匹配，建议改成"xxx千帕、xxx{u}"顿号双写形式',
                })

    report = {
        'range': f'{start} ~ {end}',
        'low_count': len(rows),
        'category_counts': {k: len(v) for k, v in cats.items()},
        'by_question': [
            {'question_id': qid, 'total': v['total'], 'low': v['low'],
             'cats': dict(v['cats']), 'qtext': next((x['qtext'] for x in rows if x['question_id']==qid), '')[:50]}
            for qid, v in sorted(qstat.items(), key=lambda x: -x[1]['low'])
        ],
        'repair_suggestions': fixes,
        'details': rows,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    # 人类可读报告
    cn = {'asr_garbled':'ASR识别错字','wrong_direction':'人员答错(混淆)','unit_mismatch':'单位/措辞不匹配(可修复)','incomplete':'答案截断/过短','genuine_miss':'确实漏要点'}
    print(f"═══ peixun 例行审计 {start}~{end} ═══")
    print(f"低分(<60)答题: {len(rows)} 次\n")
    for k, v in sorted(cats.items(), key=lambda x: -len(x[1])):
        print(f"◆ {cn.get(k,k)}: {len(v)} 次")
        for e in v[:6]:
            print(f"   - 题{e['question_id']} {e['staff_name']} {e['score']}分 [{e['detail']}]")
        if len(v) > 6: print(f"   ... 等共{len(v)}条")
        print()
    print(f"◆ 需修复建议: {len(fixes)} 条")
    for f in fixes[:8]:
        print(f"   - 题{f['question_id']} {f['qtext']}: {f['suggestion']}")
    print(f"\n结构化JSON: {OUT}")

if __name__ == '__main__':
    main()
