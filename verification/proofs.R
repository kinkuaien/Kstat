# Numeric approximations in the optional derivations. Compute these from
# the examples using base R, without evaluating any course text as R code.
options(OutDec = ".", digits = 17)
emit <- function(id, ...) {
  values <- c(...)
  stopifnot(length(values) > 0, all(is.finite(values)))
  cat(id, sprintf("%.17g", values), sep = "\t")
  cat("\n")
}
emit("C02-U05", mean(c(1:5, 100)) - mean(1:6))
emit("C04-U03", pnorm(52, 50, c(4, 2), lower.tail = FALSE))
emit("C05-U07", sqrt(dbinom(1, 1, .21) * dbinom(0, 1, .21) / 100))
limits <- qchisq(c(.025, .975), df = 7)
emit("C05-U08", limits, 7 / rev(limits))

critical <- qnorm(.05, 3400, 680 / sqrt(100))
emit("C06-U03", qnorm(.05), pnorm(critical, 3468, 68))
emit("C06-U04", qnorm(.95, lower.tail = FALSE), pnorm(-1.645))
p <- pnorm(-1.8)
emit("C06-U05", p, .05 - p, p - .01)
emit("C06-U06", pnorm(105, 100, 10 / sqrt(9), lower.tail = FALSE))
emit("C06-U07", 24 / (24 + 156))
z <- (186 - 175) / (18 / sqrt(10))
p <- pnorm(186, 175, 18 / sqrt(10), lower.tail = FALSE)
emit("C07-U01", 18 / sqrt(10), z, p, 2 * p)
height <- c(1.69, 1.77, 1.64, 1.59, 1.63, 1.59, 1.58, 1.68, 1.69, 1.69)
t.before <- t.test(height, mu = 1.6)$statistic
height[2] <- 1.86
after <- t.test(height, mu = 1.6)
emit("C07-U02", t.before, after$stderr, after$statistic)
observed <- 1.04875 / .065
tail.p <- pchisq(observed, 7, lower.tail = FALSE)
emit("C07-U05", observed, tail.p, qchisq(tail.p, 7), 2 * tail.p)
mse <- 17.388 / 20
emit("C09-U08", sqrt(2 * mse / 5), qtukey(.95, 5, 20), qtukey(.95, 5, 20) * sqrt(mse / 5))
grass <- cor.test(c(.5, 1.2, 2.1, 3.3, 3.9, 5.5, 8), c(2.1, 2.6, 5.5, 6.1, 9.5, 10.1, 11.5))
emit("C11-U03", grass$p.value)
emit("C11-U05", cor(c(30, 10, 20, 40), c(16, 1, 4, 16), method = "spearman"))
possible <- combn(1:8, 4, sum)
emit("C13-U09", mean(abs(possible - 18) >= 7), mean(abs(possible - 18) >= 8))
emit("C14-U04", 4 / sqrt(c(2, 8)))
a <- c(18, 23, 21, 16)
b <- c(17, 20, 22, 15)
emit("C14-U05", t.test(a, b, paired = TRUE)$stderr, t.test(a, b[c(2, 1, 3, 4)], paired = TRUE)$stderr)
emit("C14-U09", mean(c(5, 7, 5) - c(3, 1, 3)))
