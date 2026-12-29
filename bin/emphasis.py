"""Read teacher emphasis from the original local PDFs. Only short labels and coordinates are exported."""
import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path
import pymupdf

root = Path(__file__).resolve().parents[1]
src = Path(sys.argv[1])
plan = json.loads((root / "planning/course-map.json").read_text())
ink = {0x990000:"red",0x000080:"blue",0xcccccc:"dim"}
# Color fragments that wrap lines or consist of separate math glyphs are joined here.
repair = {
"C01-P010":"统计学与生物学的结合","C01-P011":"从描述到推断","C01-P019":"试验因素|水平","C01-P023":"准确性|精确性",
"C02-P007":"数量性状数据|计量数据|连续变量|计数数据|离散变量",
"C02-P024":"加权平均数|权重","C02-P026":"极端值与中位数","C02-P046":"离群值|样本的识别范围",
"C03-P039":"数学期望","C04-P018":"t 分布|自由度 n−1","C04-P019":"t 分布|自由度 n−1","C04-P025":"总体比率|样本比率",
"C04-P027":"De Moivre–Laplace 中心极限定理","C04-P029":"χ² 分布|自由度 n","C04-P030":"χ² 分布|自由度 n",
"C04-P040":"合并方差的自由度 n₁+n₂−2","C04-P044":"F 分布|双自由度","C04-P046":"F 分布|双自由度",
"C04-P050":"精确抽样分布|渐进抽样分布|近似抽样分布","C05-P012":"辛钦大数定理|样本均值与点估计",
"C05-P015":"方差自由度 n−1","C05-P033":"t 分布|自由度 n−1","C05-P041":"np 或 n(1−p) 小于 5",
"C05-P046":"χ² 分布|自由度 n−1","C05-P057":"辨误 · 置信水平与参数的含义",
"C06-P009":"制茶顺序完全随机","C06-P036":"假设值 3.4","C06-P038":"相伴概率|P 值|显著性水平",
"C06-P045":"单尾检验|双尾检验","C06-P049":"零假设|备择假设|显著性水平|检验统计量|相伴概率|检验临界值",
"C07-P006":"z 检验","C07-P016":"t 检验","C07-P034":"χ² 检验","C07-P035":"双尾 χ² 检验|相伴概率|检验临界值",
"C08-P004":"F 分布|双自由度|F 检验","C08-P018":"t 检验","C08-P023":"方差同质性|F 检验",
"C08-P034":"区间估计|置信度|假设检验|相伴概率|P 值",
"C09-P005":"t 检验","C09-P006":"t 检验|方差分析",
"C10-P009":"协变关系|协变量|因果关系|因变量|自变量|平行关系|回归分析|相关分析",
"C10-P027":"样本回归截距|总体回归截距|样本回归系数|总体回归系数|乘积和|离均差平方和",
"C10-P035":"回归平方和|离回归平方和|残差平方和",
"C13-P005":"拟合优度检验","C13-P021":"列联表期望频数","C13-P039":"秩和检验|秩|秩和",
"C13-P050":"Wilcoxon 符号秩统计量","C14-P006":"调查|普查|全面调查|抽样调查|总体|样本",
"C14-P033":"拉丁方设计|n × n 拉丁方","C14-P035":"标准拉丁方","C14-P038":"局部控制|完全区组",
"C14-P051":"正交表的选择","C14-P057":"按主效列实施处理组合",
"SUM-P005":"随机变量的数字特征|二项分布|泊松分布|正态分布",
"SUM-P008":"Neyman–Pearson 假设检验理论",
"SUM-P011":"方差分析的数学模型|显著性检验与 F 检验|多重比较|方差分析的基本条件",
"SUM-P013":"Pearson 相关系数|相关系数的显著性检验|Spearman 秩相关系数|Kendall 秩相关系数",
"SUM-P015":"重复|随机|局部控制|成组设计与配对设计|随机区组设计|裂区设计|正交设计"
}
for n in (43,44,45,46):repair["C09-P%03d"%n]="F 检验"
for n in (40,41):repair["C10-P%03d"%n]="回归系数的 t 检验|回归方程的 F 检验"
for n in (27,31):repair["C11-P%03d"%n]="Spearman 秩相关系数"
for n in (35,36):repair["C11-P%03d"%n]="Kendall 秩相关系数"
for n in (24,25):repair["C13-P%03d"%n]="Fisher 精确检验"
repair["C10-P058"]="F 检验"
blue = {
"C02-P035":"半极差与极差的关系","C02-P038":"相对变异程度|无量纲",
"C03-P048":"试验次数 n|事件发生概率 p","C06-P011":"组合数 C(8, 4) = 70","C06-P012":"组合数 C(8, 4) = 70",
"C06-P013":"组合数 C(8, 4) = 70|全猜中概率 1/70",
"C06-P047":"相伴概率|P 值|观测结果和更极端的结果","C06-P048":"相伴概率|P 值|观测结果和更极端的结果",
"C11-P025":"Spearman 秩相关|Kendall 秩相关",
"C13-P035":"符号检验|差值的总体中位数",
"C14-P038":"处理、重复、行列数相等","C14-P052":"正交试验次数的自由度下限",
"SUM-P011":"F 检验与 t 检验的关系"
}
# Map only the explicitly colored lines in the final course overview to their corresponding units.
# The advancing TOC, line numbers and dark template bullets have no bearing on exam priorities.
summary = {
  1:{"red":[7],"blue":[4]},
  2:{"red":[4,5,6,7,8,9,10],"dim":[11]},
  3:{"red":[7,8,9,10,11,13],"blue":[15,16]},
  4:{"red":[3,4,6,9],"dim":[8,10]},
  5:{"red":[2,5,6,7,8],"dim":[4,9]},
  6:{"red":[3,4,5,6],"blue":[7,8,9],"dim":[10]},
  7:{"red":[1,2,5],"blue":[4]},
  8:{"red":[1],"dim":[5]},
  9:{"red":[2,5,7,8,9],"blue":[11],"dim":[6,10]},
  10:{"red":[3,5],"blue":[11],"dim":[6,10]},
  11:{"red":[2,3,5,6],"dim":[4]},
  13:{"red":[2,3,4,5,7,9],"blue":[8],"dim":[6,11]},
  14:{"red":[4,5,6,9,10,11]}
}
maps,units={},{}
for position,chapter in enumerate(plan["sources"]):
    path=src/chapter["file"]
    assert hashlib.sha256(path.read_bytes()).hexdigest()==chapter["sha256"]
    normal=chapter["id"]!="SUM"
    if normal:
        for shade,nums in summary[chapter["chapter"]].items():
            for n in nums:
                u=chapter["units"][n-1]
                assert u["id"] not in units
                units[u["id"]]={"kind":shade,"page":"SUM-P%03d"%(position+3)}
    with pymupdf.open(path) as d:
        for p,info in zip(d,chapter["pages"]):
            pid=info["id"]
            data=defaultdict(list)
            rects=[]
            for b in p.get_text("dict",flags=pymupdf.TEXTFLAGS_DICT & ~pymupdf.TEXT_PRESERVE_IMAGES)["blocks"]:
                for line in b.get("lines",[]):
                    for s in line["spans"]:
                        color=ink.get(s["color"]);text=s["text"].strip()
                        if not color or not text:continue
                        if normal and color=="dim":continue
                        x1,y1,x2,y2=s["bbox"]
                        val=[round(100*v/size,2) for v,size in zip([x1,y1,x2-x1,y2-y1],[p.rect.width,p.rect.height]*2)]
                        rects.append([color,*val]);data[color].append(text)
            if not data:continue
            if pid in repair:
                assert data["red"],pid
                data["red"]=repair[pid].split("|")
            if pid in blue:
                assert data["blue"],pid
                data["blue"]=blue[pid].split("|")
            if pid=="SUM-P002":data["dim"]=["第十二章 协方差分析","第十五章 R 语言基础"]
            maps[pid]={**{k:list(dict.fromkeys(v)) for k,v in data.items()},"rects":rects}
for u,row in units.items():assert row["kind"] in maps[row["page"]]
result=dict(overview=units,marked=maps)
(root/"course/emphasis.json").write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n")
for k in ("red","blue","dim"):
    print(k,sum(1 for rec in units.values() if rec["kind"]==k),"units,",sum(1 for rec in maps.values() if k in rec),"pages")
print(len(maps),"marked pages")
