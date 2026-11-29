#!/usr/bin/env python3
"""检查每个 jsx/js 文件里用到的标识符是否都有来源。

起因：拆文件三次漏搬依赖（ShiftCalendar / getDeviceId），每次都是
npm run build 通过、md5 一致、容器 healthy、公网 200，五道闸全拦不住，
只有真渲染到那一页才崩。这个脚本把这类错误提前到本地。

判据：文件里出现的「大写开头组件」和「小写函数调用」必须满足其一：
  ① 本文件定义（function / const / var）
  ② 本文件 import（default 或 named）
  ③ 从相对路径模块 import，且该模块确实 export 了这个名字
  ④ JavaScript 内建 / 浏览器全局 API

用法：
  python3 check_deps.py              # 检查全部
  python3 check_deps.py src/x.jsx    # 检查指定文件
"""
import re
import sys
import os
import glob

BUILTIN = set("""
Audio Blob Date Error Promise String Number Boolean Object Array JSON Math
WebSocket URL URLSearchParams Map Set WeakMap RegExp Function Symbol BigInt
React useState useEffect useRef useCallback useMemo useContext useReducer
console window document localStorage sessionStorage navigator location
setTimeout clearTimeout setInterval clearInterval requestAnimationFrame
fetch alert confirm prompt parseInt parseFloat isNaN isFinite encodeURIComponent
decodeURIComponent encodeURI decodeURI Intl Option FormData FileReader
Image AudioContext MediaRecorder MediaStream SpeechSynthesisUtterance
speechSynthesis DOMException AbortController Response Request Headers
TextDecoder TextEncoder Uint8Array Float32Array ArrayBuffer Notification
IntersectionObserver ResizeObserver MutationObserver CustomEvent Event
HTMLElement Element Node Fragment Suspense
rgba rgb hsl hsla linearGradient radialGradient gradient rotate translateX
translateY translate scale skew calc repeat var url cubicBezier steps minmax
matrix perspective blur brightness saturate opacity grayscale sepia invert
""".split())


def exports_of(path):
    """列出某模块 export 的名字。"""
    try:
        src = open(path, encoding="utf-8").read()
    except Exception:
        return set()
    names = set(re.findall(r"export\s+(?:default\s+)?(?:function|const|class|let|var)\s+(\w+)", src))
    names |= set(re.findall(r"export\s+default\s+function\s+(\w+)", src))
    names |= set(re.findall(r"export\s*\{\s*([^}]+)\s*\}", src) and
                 [n.strip().split(" as ")[-1].strip()
                  for grp in re.findall(r"export\s*\{\s*([^}]+)\s*\}", src)
                  for n in grp.split(",") if n.strip()])
    return names


def check(path):
    src = open(path, encoding="utf-8").read()

    defined = set()
    # 本文件定义
    defined |= set(re.findall(r"(?:function|const|let|var)\s+(\w+)\s*[=(]", src))
    # 函数参数（含解构）：function f({ a, b }) / const g = ({c}) =>
    for grp in re.findall(r"function\s+\w+\s*\(\s*\{([^}]*)\}", src):
        defined |= {n.strip().split(":")[0].strip() for n in grp.split(",") if n.strip()}
    for grp in re.findall(r"function\s+\w+\s*\(([^)]*)\)", src):
        defined |= {n.strip().split("=")[0].strip() for n in grp.split(",")
                    if n.strip() and n.strip()[0].isalpha()}
    for grp in re.findall(r"=\s*\(\s*\{([^}]*)\}\s*\)\s*=>", src):
        defined |= {n.strip().split(":")[0].strip() for n in grp.split(",") if n.strip()}
    # 数组解构：const [a, setA] = useState(...) / = someHook(...)
    for grp in re.findall(r"(?:const|let|var)\s*\[([^\]]+)\]\s*=", src):
        defined |= {n.strip() for n in grp.split(",") if n.strip()}
    # 对象解构：const { a, b: c } = ...
    for grp in re.findall(r"(?:const|let|var)\s*\{([^}]+)\}\s*=", src):
        defined |= {n.strip().split(":")[-1].strip() for n in grp.split(",") if n.strip()}
    # default import
    defined |= set(re.findall(r"import\s+(\w+)\s*(?:,|from)\s", src))
    # named import
    for grp in re.findall(r"import\s*\{([^}]+)\}\s*from", src):
        for n in grp.split(","):
            n = n.strip().split(" as ")[-1].strip()
            if n:
                defined.add(n)
    # 相对路径模块的 export
    base = os.path.dirname(path) or "."
    for rel in re.findall(r'from\s+"(\./[^"]+|\.\./[^"]+)"', src):
        p2 = os.path.normpath(os.path.join(base, rel))
        if os.path.exists(p2):
            defined |= exports_of(p2)

    problems = []
    # JSX 组件 <Xxx
    for m in re.finditer(r"<([A-Z]\w+)", src):
        name = m.group(1)
        if name not in defined and name not in BUILTIN:
            problems.append((name, "JSX 组件"))
    # 裸函数调用 xxx(
    skip = {"if", "for", "while", "switch", "catch", "return", "typeof",
            "function", "import", "export", "throw", "new", "delete", "async",
            "await", "else", "try", "finally", "do", "yield", "void",
            "instanceof", "in", "of", "case", "default"}
    for m in re.finditer(r"(?<![\w.$])([a-z]\w{3,})\s*\(", src):
        name = m.group(1)
        if name in defined or name in BUILTIN or name in skip:
            continue
        problems.append((name, "函数调用"))
    return sorted(set(problems))


def main():
    targets = sys.argv[1:] or (
        glob.glob("src/**/*.jsx", recursive=True) + glob.glob("src/**/*.js", recursive=True)
    )
    bad = 0
    for t in targets:
        if not os.path.exists(t):
            continue
        probs = check(t)
        if probs:
            bad += 1
            print("\n警告 %s" % t)
            for name, kind in probs:
                print("    %s: %s" % (kind, name))
    if bad == 0:
        print("✓ 所有文件依赖完整")
    else:
        print("\n%d 个文件有可疑依赖" % bad)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
