"""离线复算首轮公开证据；--export 将完整对照写成 Parquet 和摘要 JSON。"""
import argparse
import csv
import hashlib
import json
import math
from collections import Counter
from decimal import Decimal
from fractions import Fraction
from itertools import combinations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / '首轮证据'


def model_id(name):
    # 只消除供应商路径、大小写和版本标点；保留日期、preview、internal 等后缀。
    slug = name.rsplit('/', 1)[-1].lower().replace('.', '-')
    return {'tencent-hy4': 'hy4'}.get(slug, slug)


def insert_unique(mapping, key, value):
    if key in mapping:
        raise ValueError(f'无法唯一匹配 {key}')
    mapping[key] = value


def count_from_rate(rate, total):
    value = rate * total
    if not math.isclose(value, round(value), abs_tol=1e-6):
        raise ValueError(f'不能从 {rate} 和 {total} 还原题数')
    return round(value)


def comparisons(case, first, second):
    """每行一个共同模型对，各列只在自己的量表内比较。"""
    records = []
    for a, b in combinations(sorted(first.keys() & second.keys()), 2):
        x, y = first[a]-first[b], second[a]-second[b]
        status = 'tie' if x == 0 or y == 0 else 'same' if (x > 0) == (y > 0) else 'reverse'
        records.append(dict(case=case, model_a=a, model_b=b, gap_left=float(x), gap_right=float(y), outcome=status))
    return records


def trial_summary():
    evidence = json.loads((DATA/'vals_trials.json').read_text(encoding='utf8'))
    all_runs = evidence['runs']
    target = 'anthropic/claude-sonnet-5-5'
    runs = {r['run']:r['scores'] for r in all_runs if r['model'] == target}
    if len(runs) != 3:
        raise ValueError('没有找到三次公开运行')
    keys = set.union(*(set(scores) for scores in runs.values()))
    if len(keys) != 66:
        raise ValueError('逐题记录与当前 66 题设计不一致')
    common = sorted(k for k in keys if all(scores.get(k) is not None for scores in runs.values()))
    patterns = Counter(sum(scores[k] == 100 for scores in runs.values()) for k in common)
    per_run = {label:dict(records=len(scores),known=sum(v is not None for v in scores.values()),
                          passed=sum(v == 100 for v in scores.values()),
                          common_passed=sum(scores[k] == 100 for k in common)) for label,scores in runs.items()}
    # 题是配对单位。三个运行共有的 51 题内，对 Run 2 减 Run 3 的通过率差做抽样敏感性分析。
    from random import Random
    from statistics import quantiles
    differences = [(runs['Run 2'][k] - runs['Run 3'][k]) / 100 for k in common]
    rng = Random(20261122)
    replicates = [100 * sum(rng.choices(differences, k=len(common))) / len(common) for _ in range(10000)]
    bounds = quantiles(replicates, n=40, method='inclusive')
    paired = dict(contrast='Run 2 minus Run 3, common tasks only', pp=100*sum(differences)/len(common),
                  ci95_pp=[bounds[0],bounds[-1]], replicates=len(replicates), seed=20261122)
    return dict(paired=paired,models=len({r['model'] for r in all_runs}),runs=len(all_runs),target=target,
                gemini_carbon_runs=sum(r['model']=='google/gemini-4-carbon' for r in all_runs),
                per_run=per_run, common_tasks=len(common),passes_in_three=dict(sorted(patterns.items())),
                inconsistent=patterns[1]+patterns[2])


def run():
    inputs = ('aihot_snapshot.json', 'primary.json', 'aa_public.csv', 'epoch_simpleqa.csv', 'vals_trials.json')
    digests = {name:hashlib.sha256((DATA/name).read_bytes()).hexdigest() for name in inputs}
    if digests != json.loads((DATA/'SHA256.json').read_text(encoding='utf8')):
        raise ValueError('输入与冻结快照不一致')
    snapshot = json.loads((DATA/inputs[0]).read_text(encoding='utf8'))
    primary = json.loads((DATA/inputs[1]).read_text(encoding='utf8'))
    with (DATA/'aa_public.csv').open(encoding='utf-8-sig', newline='') as f:
        questions = list(csv.DictReader(f))
    with (DATA/'epoch_simpleqa.csv').open(encoding='utf-8-sig', newline='') as f:
        runs = list(csv.DictReader(f))
    if len(questions) != len({r['question_id'] for r in questions}) or len(questions) != 300:
        raise ValueError('公开子集题号异常')

    correct, wrong, net, public_net, private_net, epoch_scores = {}, {}, {}, {}, {}, {}
    unmatched = []
    for row in primary['qa_aa']:
        m = model_id(row['release'])
        c = count_from_rate(row['accuracy'], 3000)
        w = count_from_rate(row['hallucination'], 3000-c)
        if not math.isclose((c-w)/30, row['net'], abs_tol=1e-6):
            raise ValueError(f'净分公式与发布值不一致 {m}')
        insert_unique(correct, m, c)
        wrong[m], net[m] = w, c-w
        group = row['groups']
        public_net[m] = count_from_rate(group['public']['netScore']/100, 300)
        private_net[m] = count_from_rate(group['private']['netScore']/100, 2700)
        if public_net[m] + private_net[m] != net[m]:
            raise ValueError(f'分组分数无法还原全量 {m}')
        matches = [r for r in runs if model_id(r['Model version'].rpartition('_')[0]) == m
                   and r['Model version'].rpartition('_')[2] == row['effort'] and row['effort']]
        if len(matches) == 1:
            epoch_scores[m] = Decimal(matches[0]['mean_score'])*100
        else:
            unmatched.append(m)

    results, cases = [], {}
    def add(case, left, right):
        records = comparisons(case,left,right)
        results.extend(records)
        cases[case] = dict(models=len(left.keys() & right.keys()), pairs=len(records),
                           outcomes=dict(Counter(r['outcome'] for r in records)))

    add('QA_correct_vs_net_counts', correct, net)
    add('QA_public_vs_private_net_counts', public_net, private_net)
    add('QA_Epoch_pct_vs_AA_net_points',epoch_scores,{m:Decimal(v)/30 for m,v in net.items()})
    scores, labels = {}, {}
    for src in ('terminal_aa','terminal_vals'):
        scores[src], labels[src] = {}, {}
        for row in snapshot[src]['rows']:
            key = (row['provider'],model_id(row['model']))
            insert_unique(scores[src],key,Decimal(row['score'].removesuffix('%')))
            labels[src][key] = row['config']
    # 保留机构标签验证同名同厂，先取交集再降为可读模型名。
    lft, rgt = scores['terminal_aa'],scores['terminal_vals']
    common = sorted(lft.keys() & rgt.keys())
    if len({m for _,m in common}) != len(common):
        raise ValueError('不同提供方的同名型号需要人工消歧')
    left, right = {m:lft[p,m] for p,m in common}, {m:rgt[p,m] for p,m in common}
    add('TB_all_visible_pct',left,right)
    strict = [m for p,m in common if labels['terminal_aa'][p,m] == labels['terminal_vals'][p,m]
              and labels['terminal_aa'][p,m] in ('High 推理','Max 推理','xHigh 推理','Medium 推理','Low 推理')]
    add('TB_matching_effort_no_flag_pct',{m:left[m] for m in strict},{m:right[m] for m in strict})

    model_a,model_b='gpt-6-2-astra','gemini-4-carbon'
    threshold=Fraction(correct[model_a]-correct[model_b],wrong[model_a]-wrong[model_b])
    audit=primary['audit']
    upstream_aa = {model_id(r['slug']):r['terminalBench40']*100 for r in primary['terminal_aa']}
    upstream_vals = {model_id(k):v for k,v in primary['terminal_vals'].items()}
    demo = ['gemini-4-carbon','claude-sonnet-5-5']
    for m in demo:
        if abs(float(left[m])-upstream_aa[m])>0.051 or abs(float(right[m])-upstream_vals[m]['accuracy'])>0.051:
            raise ValueError(f'榜上案例未与发布方核对 {m}')
    # 固定正确与错误题数，只改变错误代价。放大四倍，避免分数临界处出现浮点平局。
    weight_grid = {}
    for numerator in range(5):
        adjusted = {m:4*correct[m]-numerator*wrong[m] for m in correct}
        rows = comparisons('grid', correct, adjusted)
        weight_grid[str(numerator/4)] = dict(Counter(r['outcome'] for r in rows))
    summary = dict(cases=cases, qa=dict(weight_grid=weight_grid,upstream_rows=len(primary['qa_aa']),epoch_rows=len(runs),
                  epoch_direct_log_links=sum(bool(r['Logs']) for r in runs),unmatched=sorted(unmatched),
                  public_topics=dict(Counter(r['domain'] for r in questions)), pair={
                  m:dict(correct=correct[m],wrong=wrong[m],net_points=net[m]/30) for m in (model_a,model_b)},
                  weight_threshold=str(threshold)), audit=dict(sample=audit['sample'],flagged=len(audit['issues']),
                  ids=[i['original_index'] for i in audit['issues']]),
                  terminal=dict(trials=trial_summary(), visible_per_source={k:len(v) for k,v in scores.items()},unmatched={
                  'only_aa':[m for _,m in sorted(lft.keys()-rgt.keys())],
                  'only_vals':[m for _,m in sorted(rgt.keys()-lft.keys())]},primary_example={
                  m:dict(aa_pct=upstream_aa[m],vals_pct=upstream_vals[m]['accuracy'],
                         vals_se_pp=upstream_vals[m].get('stderr')) for m in demo}))
    return summary,results


def export(summary, records):
    import duckdb
    target = DATA/'模型对.parquet'
    db = duckdb.connect()
    from tempfile import TemporaryDirectory
    temp = target.with_suffix('.tmp.parquet')
    with TemporaryDirectory() as directory:
        source = Path(directory)/'pairs.json'
        source.write_text(json.dumps(records),encoding='utf8')
        pairs = db.read_json(str(source))
        pairs.project('"case" AS benchmark_case, model_a, model_b, gap_left, gap_right, outcome').order('benchmark_case,model_a,model_b').write_parquet(str(temp))
    db.close()
    temp.replace(target)
    (DATA/'复算摘要.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n',encoding='utf8')


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--export',action='store_true')
    args=parser.parse_args()
    summary,records=run()
    if args.export:
        export(summary,records)
    print(json.dumps(summary,ensure_ascii=False,indent=2))
