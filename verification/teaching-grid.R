# Base R numerical tables for the offline interface. No datasets required.
options(digits=16, warn=2)
out <- function(name,x) {
    stopifnot(all(is.finite(x)))
    cat(name, paste(sprintf("%.15g", x),collapse=","),"\n",sep="\t")
}
for(a in c(.01,.05,.1)) {
    for(n in 2:20){
        d <- (0:40)/20
        ref <- pf(qf(a,2,3*(n-1),lower.tail=FALSE),2,3*(n-1),ncp=2*n*d^2,lower.tail=FALSE)
        check <- power.anova.test(groups=3,n=n,between.var=d^2,within.var=1,sig.level=a)$power
        stopifnot(max(abs(ref-check))<1e-12)
        out(paste("power",a,n,sep="/"),ref)
    }
    out(paste0("q/",a),qtukey(1-a,2:5,20))
    out(paste0("duncan/",a),qtukey((1-a)^(1:4),2:5,20))
}

# Match the seeds and call order in course/r.json. Only summaries enter the web bundle.
set.seed(2026)
out("rbinom",c(rbinom(1,10,.5),rbinom(1,10000,.5)))
set.seed(2026)
out("rnorm",c(mean(rnorm(10)),mean(rnorm(10000))))
set.seed(2026)
h <- hist(rnorm(5000),plot=FALSE)
stopifnot(all(h$breaks==seq(-4,4,.5)))
out("hist",h$counts)
out("tooth_dose",as.numeric(with(ToothGrowth,tapply(len,dose,mean))))

