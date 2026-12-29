# 只读取配套教材的六个数据文件，不装包、不 source 其程序。
# Rscript --vanilla verification/reference.R /path/to/PriBioStatR
options(warn = 2, digits = 16)
args <- commandArgs(trailingOnly = TRUE)
stopifnot(length(args) == 1)
fingerprints <- c(
  wheatGrains = "beacf00695699d8a2905dcc65c0cb9fe",
  studentHeight = "6c1443a4912affb1b9900315fde4abd8",
  pigHR = "320f0b4c1213c9a2d6068e4bcb66d20b",
  calvesWeight = "90be10080ba4aeb19848a17d2228d45e",
  nitrogenGrass = "cae3583651c59a765ba6f59693dd2621",
  drugPPBR = "551b519588b33f6f06444b29846851a1"
)
for (id in names(fingerprints)) {
  path <- file.path(args[1], "data", paste0(id, ".rda"))
  stopifnot(file.exists(path), unname(tools::md5sum(path)) == fingerprints[[id]])
  env <- new.env(parent = emptyenv())
  stopifnot(identical(load(path, envir = env), id))
  assign(id, env[[id]])
}
emit <- function(key, val) {
  stopifnot(is.numeric(val), length(val) > 0, all(is.finite(val)))
  cat(key, paste(sprintf("%.17g", unname(val)), collapse=","), sep="\t")
  cat("\n")
}
cat("version\t", as.character(getRversion()), "\n", sep = "")
pairs <- function(x) c(x$statistic, x$parameter, x$p.value)
x <- c(1:5, 100)
emit("2.wheat", table(cut(wheatGrains, seq(19,64,5), right=FALSE)))
emit("2.height", table(cut(studentHeight, seq(150,200,5), right=FALSE)))
emit("2.position", c(mean(x), median(x), var(x), sd(x), sum((x-mean(x))^2)))
emit("2.type2", quantile(x, c(.25,.5,.75), type=2))
emit("2.type7", quantile(x, c(.25,.5,.75), type=7))
# 单节样课全部允许的拖动状态和两组迁移数据，用于独立验证。
for (v in 0:100) {
  sample6 <- c(1:5, v)
  emit(paste0("sample.",v), c(mean(sample6), median(sample6), var(sample6),
    sd(sample6), quantile(sample6,c(.25,.75),type=2),quantile(sample6,c(.25,.75),type=7)))
}
dice <- as.vector(outer(1:6, 1:6, "+"))
emit("3.2", as.numeric(table(dice))/length(dice))
emit("3.3", mean(dice<=8))
p <- .0056
bound <- log(.05)/log1p(-p)
emit("3.4", c(pbinom(1,100,p,lower.tail=FALSE), bound, ceiling(bound),
  pbinom(0,533,p,lower.tail=FALSE), pbinom(0,534,p,lower.tail=FALSE)))
emit("3.5", c(ppois(1,.56,lower.tail=FALSE), ceiling(-log(.05)/p)))
pop <- 0:9
emit("4.replacement",c(mean(pop), mean((pop-mean(pop))^2), sqrt(8.25/c(5,20))))
z <- qnorm(.975)
emit("5.1", c(z,14.5+c(-1,1)*z*2.5/sqrt(25)))
emit("5.2", c(qt(.975,15),9.27+c(-1,1)*qt(.975,15)*1.4/sqrt(16)))
emit("5.3", .04+c(-1,1)*z*sqrt(.04*.96/10000))
emit("5.4", .21+c(-1,1)*(z*sqrt(.21*.79/100)+.5/100))
cd <- c(3.6,4.2,4.7,4.5,4.2,4,3.8,3.7)
emit("5.5",c(var(cd),7*var(cd)/qchisq(c(.975,.025),7)))
emit("5.6", t.test(len~supp,ToothGrowth,var.equal=TRUE)$conf.int)
emit("6.tea",c(1/choose(8,4), 1/choose(6,3), phyper(2,4,4,4,lower.tail=FALSE)))
zc <- (3.37-3.4)/(.68/sqrt(100))
emit("6.2", c(zc,qnorm(.05)))
emit("6.3", c(pnorm(zc),pnorm(-.441)))
zc <- (193-190)/(25/sqrt(100))
emit("7.1",c(zc,2*pnorm(-abs(zc))))
zc <- (186-175)/(18/sqrt(10))
emit("7.2",c(zc,pnorm(zc,lower.tail=FALSE)))
h <- c(1.69,1.77,1.64,1.59,1.63,1.59,1.58,1.68,1.69,1.69)
emit("7.4", c(mean(h),sd(h),pairs(t.test(h,mu=1.6,alternative="greater"))))
emit("7.5",binom.test(5,13,p=.2,alternative="greater")$p.value)
zc <- (.78-.8+.005)/.04
# 依课件代入，再另外给出相同右尾事件的精确概率和以 77.5 为边界的近似。
emit("7.8",c(zc,pnorm(zc,lower.tail=FALSE),pbinom(77,100,.8,lower.tail=FALSE),
              pnorm((77.5-80)/4,lower.tail=FALSE)))
xc <- 7*var(cd)/.065
emit("7.10",c(xc,2*min(pchisq(xc,7),pchisq(xc,7,lower.tail=FALSE))))
emit("8.1",pairs(var.test(len~supp,ToothGrowth)))
ac <- subset(InsectSprays,spray %in% c("A","C"))
emit("8.2",pairs(var.test(count~spray,ac)))
zc <- (81.23-70.63)/sqrt(15.64^2/32+12.08^2/48)
emit("8.3",c(zc,2*pnorm(-abs(zc))))
se <- sqrt((8*8.67+5*2.84)/13*(1/9+1/6))
tc <- (27.92-25.11)/se
emit("8.5",c(se,tc,2*pt(-abs(tc),13)))
emit("8.7",pairs(t.test(count~spray,ac,var.equal=FALSE)))
fit <- t.test(extra~group,sleep,var.equal=TRUE)
emit("8.8",pairs(fit))
s1 <- subset(sleep,group==1)
s2 <- subset(sleep,group==2)
stopifnot(identical(s1$ID,s2$ID))
emit("8.9",c(mean(s1$extra-s2$extra),sd(s1$extra-s2$extra)/sqrt(10),pairs(t.test(s1$extra,s2$extra,paired=TRUE))))
a <- anova(lm(ppbr~antibiotics,drugPPBR))
emit("9.ss",c(a[1,2],a[2,2],sum(a[,2]),a[1,4],a[1,5]))
emit("9.LSD",c(qt(.975,20)*sqrt(2*a[2,3]/5),qt(.995,20)*sqrt(2*a[2,3]/5)))
f <- lm(weight~sire,calvesWeight)
a <- anova(f)
emit("9.1",c(bartlett.test(weight~sire,calvesWeight)$p.value,shapiro.test(resid(f))$p.value,a[1,4],a[1,5]))
a <- anova(lm(extra~group,sleep))
emit("9.3",c(a[1,4],a[1,5],fit$statistic^2))
fit <- lm(DW~N,nitrogenGrass)
emit("10.1",c(coef(fit),summary(fit)$r.squared))
emit("10.2",vapply(1:4,function(i) unname(coef(lm(anscombe[[4+i]]~anscombe[[i]]))[2]),numeric(1)))
r <- with(nitrogenGrass,cor.test(N,DW))
emit("11.1",c(r$estimate,pairs(r),r$conf.int))
a <- anova(fit)
emit("11.2",c(a[1,4],a[1,5]))
r <- with(nitrogenGrass,cor.test(N,DW,method="spearman"))
emit("11.5",c(r$estimate,r$p.value))
r <- with(nitrogenGrass,cor.test(N,DW,method="kendall"))
emit("11.7",c(r$estimate,r$p.value))
obs <- c(1503,99)
ex <- sum(obs)*c(.75,.25)
xc <- sum((abs(obs-ex)-.5)^2/ex)
emit("13.1",c(xc,pchisq(xc,1,lower.tail=FALSE)))
emit("13.2",pairs(chisq.test(c(315,101,108,32),p=c(9,3,3,1)/16)))
smoke <- matrix(c(50,250,5,195),nrow=2,byrow=TRUE)
emit("13.5",c(as.vector(t(chisq.test(smoke)$expected)),pairs(chisq.test(smoke,correct=TRUE)),pairs(chisq.test(smoke,correct=FALSE))))
signs <- function(d) c(sum(d>0),sum(d<0),sum(d==0),binom.test(sum(d>0),sum(d!=0),.5)$p.value)
emit("13.11",signs(c(168,170,174,181,175,178,183,169,179,181)-180))
emit("13.12",signs(pigHR$BHR-pigHR$AHR))
ds <- (pigHR$AHR-pigHR$BHR)[1:5]
emit("13.signed",c(sum(rank(abs(ds))[ds<0]),sum(rank(abs(ds))[ds>0])))
yield <- c(700.14,723.24,693,742.98,666.12,740.88,643.02,655.20)
emit("13.ranks",c(sum(rank(yield)[1:4]),sum(rank(yield)[5:8])))
# 一种满足行列约束的示例布局，用于验证规则，不限制学生的合法排列。
grid <- outer(0:4,0:4,function(i,j) (i+j)%%5)
stopifnot(all(apply(grid,1,function(x) setequal(x,0:4))),all(apply(grid,2,function(x) setequal(x,0:4))))
emit("14.1",c(nrow(grid),ncol(grid),length(grid),as.numeric(table(grid))))
emit("summary.17",c(mean(c(1.2,1.3,1.4)),mean(c(1.3,1.4,1.5)),sd((12:14-13:15)/10)))
