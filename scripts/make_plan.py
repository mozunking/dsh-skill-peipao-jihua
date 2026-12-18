#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""计划倒排与超载判定：从截止日往回推，算能不能排下。

两种模式：
  total  总量倒排：--total 总量 --unit-hours 单位耗时
  score  目标分倒排：--cur 当前分 --target 目标分 --eff 提分效率(分/小时)

用法：
  python3 make_plan.py --mode total --deadline 2027-01-20 --total 8 --unit-hours 4 --hours-week 5
  python3 make_plan.py --mode score --deadline 2027-06-07 --cur 70 --target 110 --eff 0.22 --hours-week 6

退出码：0 排得下 / 1 超载（仍出建议）/ 2 参数错误
"""

import argparse
import sys
from datetime import date, datetime, timedelta

BUFFER = 0.8          # 留 20% 缓冲
MAX_DAILY = 10        # 每天超过 10 小时的"计划"是自我欺骗


def parse_date(s):
    try:
        return datetime.strptime(s, "%Y-%m-%d").date()
    except ValueError:
        raise ValueError(f"日期格式应为 YYYY-MM-DD，收到 {s!r}")


def weeks_between(a, b):
    return (b - a).days / 7


def grade_overload(ratio):
    """ratio = (需要 - 可用) / 可用"""
    if ratio <= 0:
        return "不超载", 0
    if ratio <= 0.10:
        return "轻微超载", 1
    if ratio <= 0.30:
        return "中度超载", 2
    if ratio <= 1.00:
        return "重度超载", 3
    return "不可达", 4


def advice(level, need, avail, usable_weeks):
    """按超载等级给建议（只给该等级真正可行的，不给一堆空选项）"""
    over = need - avail
    if level == 0:
        return [f"排得下，余量 {avail - need:.0f} 小时。按此执行，每周复算一次。"]
    if level == 1:
        return [
            f"轻微超载 {over:.0f} 小时（{over/avail*100:.0f}%）：",
            "  · 优先提高效率（减少切换、去掉低效环节），通常能补回来",
            "  · 或砍掉 10% 的非核心内容（扩展阅读、额外的题）",
        ]
    if level == 2:
        return [
            f"中度超载 {over:.0f} 小时（{over/avail*100:.0f}%）：必须降目标",
            f"  · 降目标：把总量砍约 {over/avail*40:.0f}%（按比例砍，不是微调）",
            f"  · 或延长周期：多 {over/ (avail/usable_weeks) / 7:.0f} 周（若截止日可移）",
            "  · 不要试图「每天多学一点」——超载 20% 时，加时长的坚持率很低",
        ]
    if level == 3:
        return [
            f"重度超载 {over:.0f} 小时（{over/avail*100:.0f}%）：努力解决不了，必须换路",
            "  · 降目标（首选）：砍到只剩核心的 2—3 块",
            "  · 换周期：把一件事拆成两个阶段（如分成两个假期各做一半）",
            "  · 换方法：找更高效的路径（换教材、找人带、放弃低性价比的部分）",
        ]
    return [
        f"不可达：需要 {need:.0f} 小时，可用只有 {avail:.0f} 小时（差 {over/avail*100:.0f}%）",
        "  · 这不是「努力」能解决的。任何「我一定加倍努力」的方案都会失败。",
        "  · 必须选一条：① 目标降到现实水平  ② 周期延长 2 倍以上  ③ 放弃这件事",
        "  · 第三条也是正当选项——拖着不做比明确放弃更消耗人。",
    ]


def build_weeks(start, deadline, weekly_need, weeks):
    """出周骨架（最多列 16 周，避免刷屏）"""
    out = []
    cur = start
    n = 0
    while cur <= deadline and n < 16:
        end = min(cur + timedelta(days=6), deadline)
        out.append((cur, end, weekly_need))
        cur = end + timedelta(days=1)
        n += 1
    return out


def main():
    ap = argparse.ArgumentParser(description="计划倒排与超载判定")
    ap.add_argument("--mode", required=True, choices=["total", "score"])
    ap.add_argument("--deadline", required=True, help="截止日 YYYY-MM-DD")
    ap.add_argument("--hours-week", type=float, required=True, help="每周真实可用小时")
    ap.add_argument("--start", default=None, help="起始日，默认今天")

    ap.add_argument("--total", type=float, help="total 模式：总量（如章节数）")
    ap.add_argument("--unit-hours", type=float, help="total 模式：每单位耗时（小时）")

    ap.add_argument("--cur", type=float, help="score 模式：当前分")
    ap.add_argument("--target", type=float, help="score 模式：目标分")
    ap.add_argument("--eff", type=float, default=0.22, help="score 模式：提分效率 分/小时（默认0.22）")

    ap.add_argument("--unit-name", default="单位", help="总量单位名（章/套/个）")
    args = ap.parse_args()

    try:
        deadline = parse_date(args.deadline)
        start = parse_date(args.start) if args.start else date.today()
    except ValueError as e:
        print(f"错误：{e}", file=sys.stderr)
        return 2

    if start >= deadline:
        print("错误：起始日不早于截止日", file=sys.stderr)
        return 2
    if args.hours_week <= 0:
        print("错误：每周可用小时必须为正", file=sys.stderr)
        return 2

    total_weeks = weeks_between(start, deadline)
    usable_weeks = total_weeks * BUFFER
    avail = usable_weeks * args.hours_week

    # 每周可用时长合理性检查
    per_day = args.hours_week / 7
    warn = []
    if per_day > MAX_DAILY:
        warn.append(f"每周 {args.hours_week:g} 小时 ≈ 每天 {per_day:.1f} 小时，"
                    f"超过 {MAX_DAILY} 小时的计划基本不可持续——建议核对是否为愿望值")

    if args.mode == "total":
        if args.total is None or args.unit_hours is None:
            print("错误：total 模式需要 --total 与 --unit-hours", file=sys.stderr)
            return 2
        if args.total <= 0 or args.unit_hours <= 0:
            print("错误：总量与单位耗时必须为正", file=sys.stderr)
            return 2
        need = args.total * args.unit_hours
        weekly_need_h = need / usable_weeks if usable_weeks else need
        weekly_need_q = args.total / usable_weeks if usable_weeks else args.total

        print(f"总量倒排")
        print(f"截止 {deadline} ｜ 今天 {start} ｜ 剩 {total_weeks:.1f} 周"
              f"（留 20% 缓冲后 {usable_weeks:.1f} 周）")
        print(f"总量 {args.total:g} {args.unit_name} × {args.unit_hours:g} 小时"
              f" = 需要 {need:.1f} 小时")
        print(f"每周 {args.hours_week:g} 小时 → 可用 {avail:.1f} 小时")
        print()
        print(f"→ 每周需完成 {weekly_need_q:.2f} {args.unit_name}，约 {weekly_need_h:.1f} 小时")
        print()

    else:
        if args.cur is None or args.target is None:
            print("错误：score 模式需要 --cur 与 --target", file=sys.stderr)
            return 2
        if args.target <= args.cur:
            print(f"目标分 {args.target:g} 不高于当前 {args.cur:g}——无需倒排，或目标定低了",
                  file=sys.stderr)
            return 2
        if args.eff <= 0:
            print("错误：提分效率必须为正", file=sys.stderr)
            return 2
        need = (args.target - args.cur) / args.eff
        weekly_need_h = need / usable_weeks if usable_weeks else need

        print(f"目标分倒排")
        print(f"截止 {deadline} ｜ 今天 {start} ｜ 剩 {total_weeks:.1f} 周"
              f"（留 20% 缓冲后 {usable_weeks:.1f} 周）")
        print(f"从 {args.cur:g} 到 {args.target:g}（+{args.target-args.cur:g} 分）"
              f"，按 {args.eff:g} 分/小时 → 需要 {need:.0f} 小时")
        print(f"每周 {args.hours_week:g} 小时 → 可用 {avail:.1f} 小时")
        print()
        print(f"→ 每周需投入 {weekly_need_h:.1f} 小时")
        print()

    ratio = (need - avail) / avail if avail > 0 else 99
    label, level = grade_overload(ratio)

    for w in warn:
        print(f"[WARN] {w}")
        print()

    print(f"判定：{label}")
    # 明确指出「需要的每周时长」与「你给的每周时长」的差
    if level > 0 and weekly_need_h > args.hours_week:
        gap_h = weekly_need_h - args.hours_week
        print(f"  关键对比：按此目标，每周需要 {weekly_need_h:.1f} 小时，"
              f"你给的是 {args.hours_week:g} 小时，差 {gap_h:.1f} 小时/周")
        print()
    for line in advice(level, need, avail, usable_weeks):
        print(f"  {line}" if not line.startswith("  ") else line)
    print()

    # 周骨架
    print("周骨架（里程碑必须可验证：能用一个动作量出来）")
    print(f"{'周':<4}{'起止':<26}{'本周量':>10}")
    print("-" * 44)
    wk = build_weeks(start, deadline, weekly_need_h,
                     int(usable_weeks) or 1)
    for i, (s, e, w) in enumerate(wk, start=1):
        if args.mode == "total":
            q = args.total / usable_weeks if usable_weeks else args.total
            amt = f"{q:.2f}{args.unit_name}"
        else:
            amt = f"{w:.1f}h"
        print(f"W{i:<3}{s.isoformat()} → {e.isoformat()}{amt:>10}")
    if len(wk) >= 16:
        print("… (只列前 16 周)")
    print()
    print("每周必做：① 复算完成率 ② 落后>25% 就重排（不是加时长） ③ 留一天完全休息")

    return 0 if level == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
