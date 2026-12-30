# All reachable settings are supplied by the production controls.
# Re-derive the allowed set independently, without importing JS answer keys.
args <- read.table(file("stdin"), col.names=c("id","value","hit"), stringsAsFactors=FALSE)
checked <- character()
eq <- function(x,y) abs(x-y)<1e-9
check <- function(id, rule, keep=c("all","first","last")) {
  keep <- match.arg(keep)
  rows <- args[args$id == id,]
  stopifnot(nrow(rows)>0, !id %in% checked, all(diff(rows$value)>0))
  ok <- rule(rows$value)
  stopifnot(is.logical(ok), length(ok)==nrow(rows), !anyNA(ok), any(ok))
  if (keep=="first") ok <- seq_along(ok)==min(which(ok))
  if (keep=="last") ok <- seq_along(ok)==max(which(ok))
  if (!identical(as.integer(ok),as.integer(rows$hit))) stop("Incorrect goal boundary for ",id)
  checked <<- c(checked,id)
}
each <- function(f) function(x) vapply(x, f, logical(1))
field <- c(76,84,78,82,86,74,80,80)
check("C01-U04",each(function(n) all(vapply(0:7,function(i)
  mean(field[1+(i+0:(n-1))%%8])==mean(field),logical(1)))))
check("C01-U07",each(function(d) eq(mean(20+d+0.25*c(-1,0,1,-0.5,0.5)),20)))
check("C02-U04",each(function(a){
  x <- c(2,2,4,8)
  a>mean(x) && eq(sum((x-a)^2)-sum((x-mean(x))^2),1)
}))
check("C02-U05",each(function(v) v>5 && eq(mean(c(1:5,v)),2*median(c(1:5,v)))))
check("C02-U06",function(n) (n*0.25)%%1==0)
check("C02-U07",function(a) eq(a*8,32))
check("C02-U08",each(function(v){
  x <- c(2,4,5,6,7,8,10,v)
  diff(range(x))==20 && eq(IQR(x,type=2),4.5)
}))
check("C02-U09",each(function(v) v==mean(c(2,4,6,v))))
check("C02-U10",each(function(m) eq(sd(c(m-6,m,m+6))/m,0.06)))
check("C03-U07",function(i) 100*(1-(1-c(.25,.5,.75)[i+1])^2)<50)
check("C03-U08",function(a) a<0 & eq(a^2,4))
check("C03-U09",function(i) 6*c(.25,.5,.75)[i+1]==3)
check("C03-U10",function(i) pbinom(0,300,c(.0056,.01,.02,.05,.1)[i+1])<=.05,"first")
check("C03-U11",function(i) {
  n <- c(5,20,100,500)[i+1]
  .56-n*(.56/n)*(1-.56/n)<.001
},"first")
check("C03-U13",function(x) {
  p <- pnorm(x,20,2,lower.tail=FALSE)
  p>=.15 & p<=.17
})
check("C03-U15",each(function(i){
  n <- c(10,20,40,80,160)[i+1]
  k <- 0:n
  sum(dbinom(k[abs(2*k-n)*5<n],n,.5))>.9
}),"first")
check("C03-U16",function(i) eq(sqrt(.2*.8/c(1,4,16,64)[i+1]),.1))
check("C04-U03",function(i) eq(4/sqrt(c(4,16,64)[i+1]),1))
check("C04-U04",function(i){
  n <- c(3,6,10,31)[i+1]
  pt((12-10)/sqrt(6/n),n-1,lower.tail=FALSE)<.05
},"first")
check("C04-U06",function(mu) eq(mu,mean(c(2,4,6))))
check("C04-U09",function(i) eq((18/6)/c(1,2,3,6)[i+1],1))
check("C05-U02",function(a) 5*3-a-4==5)
check("C05-U05",function(n) eq(qnorm(.975)/sqrt(n),qnorm(.975)/sqrt(25)/2))
check("C05-U07",function(i) pmin(c(21,400,4,30,8)[i+1],c(79,9600,96,70,12)[i+1])<5)
ss <- var(c(3.6,4.2,4.7,4.5,4.2,4,3.8,3.7))*7
check("C05-U08",function(i) ss/qchisq((1-c(.90,.95,.99)[i+1])/2,7)>1)
check("C06-U04",function(x) pnorm(x,3.4,.068)<.05,"last")
check("C06-U05",function(x) eq(pnorm(x,3400,68),.5))
check("C06-U06",function(n) pnorm(103,100,10/sqrt(n),lower.tail=FALSE)<.05,"first")
check("C06-U07",function(i) c(10,12)[i+1]>10 & pnorm(11.8,10,4/sqrt(16))>.95)
check("C06-U08",function(n) pnorm(2*sqrt(n)/4-qnorm(.95))>=.8,"first")
check("C06-U09",function(mu) mu>3370+68*qnorm(.975),"first")
check("C07-U01",function(d) eq((193+d-190)/2.5,-1.2))
check("C07-U02",function(x) eq((16.55-1.77+x)/10,1.65))
check("C07-U04",function(k) {
  exact <- pbinom(k-1,100,.8,lower.tail=FALSE)
  normal <- pnorm(k-.5,80,4,lower.tail=FALSE)
  exact<=.05 & normal>.05
})
check("C07-U05",function(v) v>=ss/qchisq(.975,7) & v<=ss/qchisq(.025,7),"first")
check("C08-U01",each(function(k){
  x <- subset(ToothGrowth,supp=="OJ")$len
  eq(var(mean(x)+k*(x-mean(x)))/var(x),.25)
}))
check("C09-U02",function(i) c(14,16,18)[i+1]==mean(c(14,16,18)))
check("C09-U05",function(k) k>0 & eq(k^2,4))
check("C09-U07",function(i) eq(c(.05,1-.95^(1/10),.05/10)[i+1],.005))
check("C09-U08",function(i) {
  pairs <- combn(1:5,2)
  pairs[2,i+1]-pairs[1,i+1]+1==5
})
centres <- rowMeans(matrix(c(
  61,100,56,113,99,103,75,62,75,102,95,103,98,115,98,94,
  58,60,60,57,57,59,54,100,57,56,67,59,58,121,101,101,
  59,46,120,115,115,93,105,75
),nrow=5,byrow=TRUE))
check("C09-U09",each(function(k) eq(sd(mean(centres)+k*(centres-mean(centres))),0)))
check("C09-U11",each(function(i){
  g <- split(sleep$extra,sleep$group)
  if(i==1) g <- rev(g)
  t <- t.test(g[[1]],g[[2]],var.equal=TRUE)
  fit <- anova(lm(extra~group,data=sleep))
  t$statistic>0 && eq(t$statistic^2,fit[1,"F value"]) && eq(t$p.value,fit[1,"Pr(>F)"])
}))
check("C10-U05",each(function(k){
  x <- 1:5
  y <- 12-1.5*(x-3)+k*c(1,-1,0,-1,1)
  eq(deviance(lm(y~x)),0)
}))
check("C10-U11",each(function(h){
  x <- 1:3
  y <- c(4,h,4)
  eq(fitted(lm(y~x))[2],h)
}))
check("C11-U02",each(function(i){
  x <- if(i==4) rep(6,5) else 4:8
  y <- list(c(2,5,3,4,6),c(6,3,5,4,2),c(6,3,2,3,6),rep(4,5),c(2,5,3,4,6))[[i+1]]
  sd(x)>0 && sd(y)>0 && eq(cor(x,y),0)
}))
check("C11-U05",each(function(i){
  x <- list(c(30,10,20,40),c(20,10,20,40),rep(20,4))[[i+1]]
  rank(x)[1]==2.5 && sum(x==x[1])==2
}))
check("C13-U02",function(i) c(1602,80,20)[i+1]/4==5)
check("C13-U03",function(i){
  e <- 556*c(9,3,3,1)/16
  o <- c(315,101,108,32)
  (e==max(e) & (o-e)^2/e < .02)[i+1]
})
check("C13-U04",function(n) n==300*55/500)
check("C13-U05",function(k) choose(4,k)*choose(4,4-k)==1,"last")
check("C13-U07",each(function(v) sum(c(168,170,174,181,175,178,183,169,179,v)!=180)==9))
check("C13-U08",each(function(x){
  before <- c(60,65,68,64,74,81,65,62,76,74,71,65,70,66,72)
  after <- c(76,80,85,77,x,87,88,76,74,74,81,85,78,72,88)
  sum(before!=after)==13
}))
check("C13-U09",each(function(i){
  b2 <- c(740.88,700.14,680,780)[i+1]
  x <- c(700.14,723.24,693,742.98,666.12,b2,643.02,655.2)
  all(rank(x)[c(1,6)]==5.5)
}))
check("C14-U10",each(function(i){
  rows <- c("1111","1222","1333","2123","2231","2312","3132","3213","3321")
  x <- matrix(as.integer(unlist(strsplit(rows,""))), ncol=4, byrow=TRUE)
  if(i==1) x[c(1,8),] <- x[c(8,1),]
  if(i==2) x[,1:2] <- x[,2:1]
  if(i==3) x[,2] <- 4-x[,2]
  if(i==4) x[c(1,5),2] <- x[c(5,1),2]
  all(apply(x,2,function(a) all(table(a)==3))) &&
    any(combn(1:4,2,function(cols) any(table(x[,cols[1]],x[,cols[2]])!=1)))
}))
check("C14-U11",each(function(i){
  cols <- list(c(1,2,4),c(1,2,4,7),c(1,2,4,6),c(1,2,4,6,7))[[i+1]]
  length(cols)==4 && bitwXor(cols[2],cols[3])==cols[4]
}))
stopifnot(setequal(checked,unique(args$id)))
cat(length(checked),"\n")
