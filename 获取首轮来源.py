"""提取上游公开材料的必要字段。用空目录接收新一轮快照。"""
import argparse
import csv
import hashlib
import io
import json
import re
from pathlib import Path
from zipfile import ZipFile

import requests
from bs4 import BeautifulSoup

AA = 'https://artificialanalysis.ai/evaluations/omniscience'
TB_AA = 'https://artificialanalysis.ai/evaluations/terminalbench-4-0'
VALS = 'https://www.vals.ai/benchmarks/terminal-bench-4'
EPOCH = 'https://epoch.ai/benchmarks/simple-qa-verified/review'
ZIP = 'https://epoch.ai/data/benchmark_data.zip'
GOOGLE = 'https://huggingface.co/datasets/google/simpleqa-verified/resolve/0dc97e0d28d8233463e005cdc4475cc2a13ba2dc/simpleqa_verified.csv'
HF = 'https://huggingface.co/datasets/ArtificialAnalysis/AA-Omniscience-Public-v1.1/resolve/1f9cbcec472000b28f9782205f1ef9498b45bd21/AA-Omniscience_dataset_public.csv'


TRAJECTORIES = 'https://www.vals.ai/benchmarks/terminal-bench-4/trajectories'


def public_trials():
    from urllib.parse import urljoin
    response = requests.get(TRAJECTORIES, timeout=30)
    response.raise_for_status()
    page = BeautifulSoup(response.content, 'html.parser')
    props = (json.loads(el['props']) for el in page.select('[props]'))
    url = urljoin(TRAJECTORIES, next(p['dataUrl'][1] for p in props if 'dataUrl' in p))
    response = requests.get(url, timeout=45)
    response.raise_for_status()
    runs = []
    for item in response.json()['runs']:
        scores = {}
        for task in item['tasks']:
            key, score = task['key'], task['pass_percentage']
            if key in scores or score not in (0, 100, None):
                raise ValueError('逐题记录重复或判分格式改变')
            scores[key] = score
        runs.append(dict(model=item['model'], run=item['label'], scores=scores))
    return dict(url=url, sha256=hashlib.sha256(response.content).hexdigest(), runs=runs)

def aa_models(soup):
    for script in soup.select('script'):
        text = script.get_text()
        if text.startswith('self.__next_f.push(') and 'initialModels' in text:
            payload = json.loads(text[len('self.__next_f.push('):-1])[1]
            if isinstance(payload, str) and '"initialModels":[' in payload:
                return json.JSONDecoder().raw_decode(payload.split('"initialModels":', 1)[1])[0]
    raise ValueError('上游页面缺失模型数组')


def capture(dest):
    dest.mkdir(exist_ok=True, parents=True)
    reserved = ['epoch_simpleqa.csv', 'aa_public.csv', 'primary.json', 'vals_trials.json']
    if any((dest / name).exists() for name in reserved):
        raise FileExistsError('请选择尚无快照文件的目录')
    hashes = {}

    def get(url):
        response = requests.get(url, timeout=45)
        response.raise_for_status()
        hashes[url] = hashlib.sha256(response.content).hexdigest()
        return response.content

    def page(url):
        return BeautifulSoup(get(url), 'html.parser')

    zip_data = ZipFile(io.BytesIO(get(ZIP))).read('simpleqa_verified.csv')
    question_data = get(HF)
    qa = []
    for model in aa_models(page(AA)):
        details = model.get('omniscienceBreakdown') or {}
        if details.get('byQuestionSet') and model.get('omniscience') is not None:
            qa.append(dict(model=model['slug'], release=model['release']['slug'], effort=(model.get('effort') or {}).get('slug'),
                           net=model['omniscience'], accuracy=details['accuracy'], hallucination=details['hallucinationRate'],
                           groups=details['byQuestionSet']))
    tb = [{k: m.get(k) for k in ('slug','name','terminalBench40')} for m in aa_models(page(TB_AA)) if m.get('terminalBench40') is not None]
    vals = {}
    for node in page(VALS).select('[props]'):
        props = json.loads(node['props'])
        if 'benchmarkView' in props:
            metrics = props['benchmarkView'][1]['tasks'][1]['overall'][1]
            vals = {key: {k: v[1][k][1] for k in ('accuracy','stderr') if k in v[1] and len(v[1][k])==2} for key,v in metrics.items()}
            break
    review = page(EPOCH)
    table = next(t for t in review.select('table') if 'original_index' in t.select_one('tr').get_text())
    issues = []
    for row in table.select('tr')[1:]:
        cells = [cell.get_text(' ',strip=True) for cell in row.select('td')]
        issues.append(dict(original_index=int(cells[0].split('.')[0]), topic=cells[1], classification=cells[2]))
    summary = review.get_text(' ',strip=True)
    found = re.search(r'(\d+) questions, we found (\d+) \(',summary)
    if not found or int(found[2]) != len(issues):
        raise ValueError('审查样本与表中条目不一致')
    keys = {r['original_index']:r for r in csv.DictReader(io.StringIO(get(GOOGLE).decode('utf-8-sig')))}
    for item in issues:
        item['published_answer'] = keys[str(item['original_index'])]['answer']
    result = dict(sha256_upstream=hashes, qa_aa=qa, terminal_aa=tb, terminal_vals=vals,
                  audit=dict(sample=int(found[1]), issues=issues))
    if not qa or not tb or not vals:
        raise ValueError('缺少上游成绩')
    (dest/'vals_trials.json').write_text(json.dumps(public_trials(), ensure_ascii=False), encoding='utf8')
    (dest/'primary.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf8')
    (dest/'epoch_simpleqa.csv').write_bytes(zip_data)
    (dest/'aa_public.csv').write_bytes(question_data)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    capture(parser.parse_args().directory)