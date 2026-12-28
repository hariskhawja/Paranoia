import type { LessonSection } from "./model";
import type { Track } from "./tracks";

function sheet(...entries: [string, ...string[]][]): LessonSection[] {
  return entries.map(([title, ...blocks], index) => ({
    id: String(index),
    title,
    blocks,
  }));
}

export const references = {
  cpp: sheet(
    [
      "Object layout and ownership",
      "Alignment can introduce padding between members and at the end. sizeof includes padding. Distinguish a non-owning view from the lifetime of the source object.",
      "std::move permits moving; it does not move by itself. Prefer RAII to pair acquisition and release; check invalidation before storing pointers, references or iterators.",
    ],
    [
      "Containers, allocation, and performance",
      "Vector is contiguous; reserve anticipates growth without changing size. Avoid repeated small growth requests. Choose a container based on iteration, access, stability, and allocation patterns, not big-O alone.",
      "An arena amortizes allocation but ties objects to a common lifetime. Measure allocations, cache behavior, and tail latency before committing to an optimization.",
    ],
    [
      "Templates, assembly, and SIMD",
      "Templates and constexpr can shift work to compile time, but inspect generated code to see what was optimized. Vectorized code must handle remainder elements and state its alignment assumptions.",
    ],
    [
      "Concurrency and market data",
      "A data race is undefined behavior. Use a release/acquire pair to publish data through the atomic; relaxed alone does not publish dependent memory. Lock-free does not mean wait-free. Account for false sharing and object reclamation.",
      "In a feed handler, detect sequence gaps before applying more deltas, and recover against a known snapshot or replay boundary.",
    ],
  ),
  aws: sheet(
    [
      "Compute and request boundaries",
      "Use Lambda for event-driven bounded work; consider a continuously running service for persistent connections or long-lived processes. Acknowledge requests only after accepting responsibility for the work.",
    ],
    [
      "Queues and retries",
      "Design handlers for duplicate delivery. Keep idempotency scoped to the operation, set a realistic visibility timeout, and use a dead-letter queue for failures that exhaust retries.",
    ],
    [
      "Data and access",
      "Use object storage for blobs, not as a relational database. Keep the metadata and object lifecycle consistent. Prefer short-lived role credentials and narrowly scoped actions and resources.",
    ],
    [
      "Operations",
      "Follow the request through logs, metrics, and traces; set alarms on user-visible symptoms. Test failure and rollback paths and recheck quotas before depending on a particular scaling limit.",
    ],
  ),
} satisfies Record<Exclude<Track, "ml">, LessonSection[]>;

export const mlReferences: Record<string, LessonSection[]> = {
  foundations: sheet(
    [
      "Risk and data",
      "Population risk = E[L]; empirical risk = ΣLᵢ/n. E[(Y−a)²|x] = Var(Y|x)+(E[Y|x]−a)².",
      "Covariate shift: P(X) changes, P(Y|X) fixed. Label shift: P(Y) changes, P(X|Y) fixed. Concept drift: P(Y|X) changes.",
    ],
    [
      "Likelihoods and targets",
      "Fixed common Gaussian variance → MSE → conditional mean. Fixed Laplace scale → MAE → conditional median. Huber clips the residual derivative at ±δ.",
      "BCE = −y ln p−(1−y)ln(1−p); CCE = −ln p_true. Both target true conditional probabilities. Poisson NLL = λ−y ln λ + constant, targeting the conditional mean.",
      "Learned Gaussian variance: ½ ln v+(y−μ)²/(2v). At the unrestricted optimum μ=E[Y|x], v=Var(Y|x), provided conditional variance is positive. Never drop parameter-dependent terms.",
    ],
    [
      "Optimization",
      "GD: θ ← θ−η∇J. For a positive-definite quadratic, 0<η<2/λ_max(H); a negative update multiplier oscillates. Condition number = λ_max/λ_min.",
      "For m independent draws, batch-gradient variance = σ²/m and SD = σ/√m. Retaining partial batches: updates = epochs × ceil(n/m).",
    ],
    [
      "Bias and variance",
      "Expected test MSE at fixed x = bias² + model variance across training datasets + conditional noise variance. Noise separates under conditional mean independence; the bias–variance cross term vanishes by centering.",
      "High error on both curves: check capacity, optimization, and noise floor. Low train error and improving but higher validation error: investigate variance and split comparability.",
    ],
    [
      "Regularization and validation",
      "For data term (w−a)²: ridge w*=a/(1+λ); lasso w*=sign(a)·max(|a|−λ/2,0). Gaussian prior → L2, Laplace prior → L1. Under Gaussian observation noise, the Gaussian-prior coefficient on mean MSE is σ²/(nτ²).",
      "Fit transformations on each training fold. In nested CV select in inner folds, refit on outer training, score on outer holdouts. Time series: purge overlapping label intervals; consider embargo for nearby dependence. E[false positives]=mα under m true nulls.",
    ],
    [
      "Metrics and decisions",
      "R²=1−RSS/TSS (center actual targets). Precision=TP/(TP+FP); recall=TP/(TP+FN); FPR=FP/(FP+TN); F1=2TP/(2TP+FP+FN).",
      "ROC-AUC counts positive–negative ranking wins plus half ties. PR uses prevalence as the no-skill baseline. Brier=mean(p−y)². With calibrated true probabilities and zero cost for correct decisions, cost threshold=C_FP/(C_FP+C_FN).",
    ],
  ),
};
