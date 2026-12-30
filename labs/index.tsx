import { Field } from "./field.tsx";
import { Accuracy, Classify, Factors, Order, SmallDifference, TableReading, Timeline } from "./classify.tsx";
import { Description, Histogram, Means } from "./descriptive.tsx";
import { Dice, Events, MassDensity, Normal, Winnings, Affine, CountLaw, Urn } from "./probability.tsx";
import { FamilyPlot, Frequency, Sampling } from "./sampling.tsx";
import { Confidence, Coverage, Likelihood, Moments } from "./estimation.tsx";
import { BinTest, Comparison, Hypotheses, Power, Rejection, Tea, TwoRates } from "./testing.tsx";
import { Anova, AnovaPower, Multiple, TwoWay } from "./anova.tsx";
import { Cloud, Coding, Curvature, Galton, Quartet, Scatter } from "./regression.tsx";
import { Contingency, Decompose, Fit, FourWays, ManyRanks, Pooled, SignLab } from "./nonparam.tsx";
import { Allocation, Arrangement, Columns, Ortho, SamplingPlan, SplitPlot } from "./design.tsx";
import type { LabProps } from "./ui.tsx";
import { Review, Reflection } from "./summary.tsx";

export function Interactive({ id, n, go, preset }: LabProps & { preset?: "height" }) {
  if (id === "C01-U01" || id === "C01-U04" || id === "SUM-U02") return <Field mode={n} />;
  if (id === "C01-U02") return <Timeline />;
  if (id === "C01-U03") return <SmallDifference />;
  if (id === "C01-U05") return <TableReading />;
  if (id === "C01-U06" || id === "C14-U03") return <Factors />;
  if (id === "C01-U07") return <Accuracy />;
  if (id === "C01-U08" || id === "C06-U06") return <Order test={n === 6} />;
  if (["C02-U01", "C04-U02", "C04-U10", "C06-U10", "C13-U01", "C14-U01", "C14-U04"].includes(id))
    return <Classify id={id} />;
  if (id.startsWith("C02")) return n < 4 ? <Histogram n={n} /> : n === 7 ? <Means /> : <Description n={n} />;
  if (id.startsWith("C03")) {
    if (n === 1 || n === 5) return <Dice start={n === 1} />;
    if (n === 3) return <Events />;
    if (n === 4) return <MassDensity />;
    if (n === 6 || n === 13) return <Normal mode={n} initialHeight={n === 13 && preset === "height"} />;
    if (n === 7) return <Winnings />;
    if (n === 8) return <Affine />;
    if (n === 12) return <Urn />;
    if (n === 2 || n === 15) return <Frequency dice={n === 2} />;
    if (n === 16) return <Sampling id={id} />;
    if ([9, 10, 11, 14].includes(n)) return <CountLaw kind={n} />;
  }
  if (id.startsWith("C04"))
    return n === 4 || n === 6 || n === 9 ? (
      <FamilyPlot kind={n === 4 ? "t" : n === 6 ? "χ²" : "F"} />
    ) : (
      <Sampling id={id} />
    );
  if (id === "C05-U01" || id === "C05-U04") return <Sampling id={id} />;
  if (id.startsWith("C05"))
    return n === 2 ? <Moments /> : n === 3 ? <Likelihood /> : n === 10 ? <Coverage /> : <Confidence mode={n} />;
  if (id === "C06-U09") return <Coverage dual />;
  if (id.startsWith("C06")) {
    if (n < 3) return <Tea fisher={n === 2} />;
    if (n === 3) return <Hypotheses />;
    if (n === 7 || n === 8) return <Power errors={n === 7} />;
    return <Rejection id={id} />;
  }
  if (id.startsWith("C07")) return n === 3 || n === 4 ? <BinTest approx={n === 4} /> : <Rejection id={id} />;
  if (id.startsWith("C08"))
    return n <= 2 ? <Rejection id={id} /> : n === 5 ? <TwoRates /> : <Comparison id={id} />;
  if (id === "SUM-U03") return <Comparison id={id} />;
  if (id.startsWith("C09")) {
    if (n === 6) return <AnovaPower />;
    if (n === 7 || n === 8) return <Multiple ranges={n === 8} />;
    if (n === 12) return <TwoWay />;
    return <Anova n={n} />;
  }
  if (id === "C10-U01") return <Galton />;
  if (id === "C10-U09") return <Quartet />;
  if (id === "C10-U10") return <Curvature />;
  if (id === "C10-U11") return <Coding />;
  if (id === "C11-U01") return <Cloud />;
  if (id.startsWith("C10") || id.startsWith("C11")) return <Scatter n={n} id={id} />;
  if (id.startsWith("C13")) {
    if (n <= 3) return <Fit multi={n === 3} />;
    if (n === 4) return <Contingency />;
    if (n === 5) return <FourWays />;
    if (n === 6) return <Decompose />;
    if (n === 9) return <Pooled />;
    if (n === 11) return <ManyRanks />;
    return <SignLab n={n} />;
  }
  if (id.startsWith("C14")) {
    if (n === 2) return <SamplingPlan />;
    if (n === 5) return <Allocation />;
    if (n === 9) return <SplitPlot />;
    if (n === 10) return <Ortho />;
    if (n === 11) return <Columns />;
    return <Arrangement n={n} />;
  }
  if (id === "SUM-U01") return <Review go={go} />;
  if (id === "SUM-U04") return <Reflection go={go} />;
  throw new Error("未登记的互动单元 " + id);
}
