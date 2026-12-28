import {
  question,
  type CourseModule,
  type LessonSection,
  type MlLesson,
  type Question,
} from "./model";

function unit(
  id: string,
  title: string,
  summary: string,
  sections: [string, ...string[]][],
  experiment: string,
  quiz: Question[],
): MlLesson {
  const lessonSections: LessonSection[] = sections.map(
    ([title, ...blocks], index) => ({
      id: String(index + 1),
      title,
      blocks,
    }),
  );
  return {
    id: "ml-" + id,
    title,
    summary,
    intro: summary,
    minutes: 12,
    sections: lessonSections,
    experiment,
    quiz,
  };
}

export const mlPhases = [
  {
    id: "foundations",
    name: "Phase I · Foundations",
    description:
      "Statistical learning, loss and likelihood, optimization, generalization, and evaluation.",
    modules: [
      {
        name: "1. Statistical learning",
        lessons: [
          unit(
            "risk",
            "Risk, hypotheses, and distribution shift",
            "Separate the model family, the objective, and the data-generating process.",
            [
              [
                "From population risk to empirical risk",
                "A hypothesis space H is the set of predictors you allow. A polynomial in x can still be linear in its fitted coefficients. Supervised learning uses supplied targets; unsupervised learning discovers structure; self-supervision derives targets from data; reinforcement learning learns a policy against cumulative reward.",
                "Population risk is R(θ) = E[L(Y, fθ(X))]. Empirical risk is the sample mean of those losses. Convergence at each fixed θ does not guarantee uniform convergence over H. Parameters are fitted on training data; hyperparameters are selected outside that fit.",
              ],
              [
                "Where error comes from",
                "Approximation error comes from a restricted model family; estimation error from finite samples; optimization error from an imperfect fit. With squared loss, the best possible predictor using X is E[Y | X]. At a fixed x, the risk of predicting a is Var(Y | x) + (E[Y | x] − a)².",
              ],
              [
                "What changed at deployment?",
                "Covariate shift changes P(X) with P(Y | X) fixed. Label shift changes P(Y) with P(X | Y) fixed. Concept drift changes P(Y | X). Look-ahead instead uses information that would not have been available at prediction time.",
              ],
            ],
            "Expand E[(Y − a)² | x] after adding and subtracting E[Y | x]. Identify why the cross term is zero.",
            [
              question(
                "1",
                "Which statement justifies fitting a cubic with linear regression?",
                [
                  "The residual must be cubic.",
                  "The fitted coefficients enter linearly, even though the features include x³.",
                  "The loss must be linear in x.",
                  "A linear model always fits a cubic with enough data.",
                ],
                1,
                "Use features 1, x, x², x³. Each is multiplied by one coefficient; none of the coefficients is multiplied by another.",
              ),
              question(
                "2",
                "What are the population MSE and irreducible MSE if deployment visits A 75% of the time?",
                ["6.75 and 3.75", "7 and 4.5", "5.25 and 3.75", "6 and 4.5"],
                0,
                "Conditional squared biases are 1 and 9. Risk is .75×5 + .25×12 = 6.75; irreducible risk is .75×4 + .25×3 = 3.75.",
                {
                  caption: "Conditional moments and predictions",
                  columns: ["Input", "Mean", "Variance", "Prediction"],
                  rows: [
                    ["A", "3", "4", "2"],
                    ["B", "8", "3", "5"],
                  ],
                },
              ),
              question(
                "3",
                "Device usage frequencies change, but the target distribution given each device type is unchanged. What is established?",
                [
                  "Concept drift",
                  "Label shift",
                  "Covariate shift",
                  "Look-ahead bias",
                ],
                2,
                "The feature marginal changes while the conditional response stays fixed.",
              ),
            ],
          ),
        ],
      },
      {
        name: "2. Loss and likelihood",
        lessons: [
          unit(
            "likelihood",
            "Likelihood and regression losses",
            "Derive training objectives from probability models without dropping parameter-dependent terms.",
            [
              [
                "Likelihood and MLE",
                "Hold observations fixed and vary θ. Under conditional independence the likelihood is a product of densities or masses. The negative log-likelihood (NLL) turns maximization into minimization and products into sums. For k successes in n Bernoulli trials, differentiate k ln p + (n−k) ln(1−p) to get p̂=k/n; k=0 or n puts the optimum on the boundary.",
              ],
              [
                "Gaussian, Laplace, and Huber",
                "Fixed common Gaussian variance gives squared error; fixed Laplace scale gives absolute error. With known unequal Gaussian variances, weight squared residuals by inverse variance. Huber uses e²/2 for |e|≤δ and δ(|e|−δ/2) otherwise; its derivative is continuous and clipped at ±δ.",
              ],
              [
                "Sum versus mean",
                "A positive global scale preserves an optimum. Dividing the data loss by n but leaving a penalty unchanged alters their relative weight. Mean loss expresses a per-observation quantity.",
              ],
            ],
            "Differentiate the Bernoulli log-likelihood twice and use concavity to justify the interior maximum.",
            [
              question(
                "1",
                "For 5 successes in 8 trials, which stationarity equation is correct?",
                [
                  "5p = 3(1−p)",
                  "8/p = 5/(1−p)",
                  "5/p = 3/(1−p)",
                  "5/(1−p) = 3/p",
                ],
                2,
                "The score is 5/p−3/(1−p), so clearing denominators gives 5(1−p)=3p and p̂=5/8.",
              ),
              question(
                "2",
                "Two Gaussian observations have residuals 2 and 3, with known variances 1 and 9. What is their combined parameter-dependent NLL?",
                ["2.5", "6.5", "5", "1.5"],
                0,
                "Each term is e²/(2v): 4/2 + 9/18 = 2.5.",
              ),
              question(
                "3",
                "Which mean-loss objective has the same minimizer as RSS + 6‖w‖² for n=30?",
                [
                  "MSE + 6‖w‖²",
                  "MSE + 180‖w‖²",
                  "MSE + (1/6)‖w‖²",
                  "MSE + 0.2‖w‖²",
                ],
                3,
                "Divide both terms by 30, so the coefficient becomes 6/30.",
              ),
            ],
          ),
          unit(
            "discrete-loss",
            "Binary, categorical, and count likelihoods",
            "Read class probabilities and expected counts as parameters of predictive distributions.",
            [
              [
                "Binary and categorical cross-entropy",
                "BCE is −y ln p−(1−y) ln(1−p). With one-hot mutually exclusive targets, categorical cross-entropy is −Σc y_c ln p_c = −ln p_true. First sum across classes, then average across observations.",
              ],
              [
                "Poisson NLL",
                "Poisson mass is λʸ exp(−λ)/y!. For observed integer y, minimize λ−y ln λ after dropping the data-only ln(y!). The rate λ is an expected count and need not be integral. Handle λ=0 by limits.",
              ],
            ],
            "Write the Bernoulli probability of the observed class for y=0 and y=1, then recover BCE by taking logs.",
            [
              question(
                "1",
                "Which expression is the mean BCE for these predictions?",
                [
                  "−ln(.2×.8×.4)/3",
                  "−ln(.8×.8×.6)/3",
                  "−ln(.8×.2×.6)",
                  "−ln(.8+.8+.6)/3",
                ],
                1,
                "Use the probability of the observed class: .8, .8, .6. The mean of the three negative logs is approximately 0.319.",
                {
                  caption: "Binary predictions",
                  columns: ["Row", "Observed y", "P(Y=1)"],
                  rows: [
                    ["1", "0", ".2"],
                    ["2", "1", ".8"],
                    ["3", "0", ".4"],
                  ],
                },
              ),
              question(
                "1",
                "The class vector is (.7, .2, .1) and class 2 is observed. What is its CCE?",
                ["−ln .7", "−ln .1", "−ln .2", "−ln(.7×.2×.1)"],
                2,
                "Only the observed class has a one in its target vector.",
              ),
              question(
                "2",
                "For observed count 3, what is ∂NLL/∂λ at λ=2?",
                ["0.5", "1", "−1.5", "−0.5"],
                3,
                "The derivative is 1−3/λ, giving −0.5. The rate can move continuously.",
              ),
            ],
          ),
          unit(
            "optimal-predictions",
            "Population-optimal predictions",
            "Distinguish a likelihood derivation from minimizing conditional expected loss.",
            [
              [
                "Mean, median, and robust location",
                "Fix x and vary a single prediction a while Y stays random. Squared risk has derivative 2(a−E[Y | x]) and second derivative 2. For absolute loss, the left and right derivatives at a are 2P(Y<a | x)−1 and 2P(Y≤a | x)−1; a median brackets zero. Huber minimizes a robust location objective, not universally mean or median.",
              ],
              [
                "Probability and rate",
                "For BCE write q=P(Y=1 | x) and J(p)=−q ln p−(1−q)ln(1−p). Its derivative is (p−q)/(p(1−p)). The optimum is p=q, including boundary cases by limits. CCE analogously targets the full conditional probability vector. Poisson expected NLL has derivative 1−E[Y | x]/λ; its optimum is the mean, with zero handled at the boundary.",
              ],
            ],
            "Derive the conditional Poisson optimum without assuming that the actual conditional count distribution is Poisson.",
            [
              question(
                "1",
                "What are the optimal squared-loss and absolute-loss predictions for this conditional distribution?",
                ["0 and 2.8", "2.8 and 0", "4 and 0", "2.8 and 4"],
                1,
                "Mean = .25×4+.15×12=2.8. Probability .60 already lies at zero, so zero is the unique median.",
                {
                  caption: "Distribution at a fixed input",
                  columns: ["Outcome", "Probability"],
                  rows: [
                    ["0", ".60"],
                    ["4", ".25"],
                    ["12", ".15"],
                  ],
                },
              ),
              question(
                "2",
                "Which step proves the interior BCE optimum is the true q?",
                [
                  "Set −q/p+(1−q)/(1−p)=0; the derivative changes from negative to positive at p=q.",
                  "Set p equal to the most probable class because rounding minimizes log loss.",
                  "Differentiate with respect to q and solve for p.",
                  "Drop the second term because 1−q is fixed.",
                ],
                0,
                "q is fixed; p varies. The derivative has sign p−q because its denominator is positive.",
              ),
              question(
                "2",
                "What happens when E[Y | x]=0 for a nonnegative count under Poisson NLL?",
                [
                  "Choose λ=1.",
                  "The model must predict negative counts.",
                  "Every λ has the same loss.",
                  "The optimum is λ=0 by the boundary limit.",
                ],
                3,
                "All the mass is at zero, and expected NLL is λ. It is minimized at zero.",
              ),
            ],
          ),
          unit(
            "uncertainty",
            "Conditional uncertainty",
            "Derive the optimal Gaussian mean and variance and recognize variance collapse.",
            [
              [
                "Condition before taking moments",
                "For Y=7X+2X²ε with independent mean-zero ε of variance 3, fixing X=x gives mean 7x and variance 12x⁴. For unconditional variance, add E[Var(Y | X)] and Var(E[Y | X]).",
              ],
              [
                "Learning variance",
                "The Gaussian loss, up to a data-independent constant, is ½ ln v + (y−μ)²/(2v). With v>0, minimizing expected loss in μ gives the conditional mean. Then ∂J/∂v=(v−E[(Y−μ)² | x])/(2v²), giving the conditional variance when positive. If an exact fit has zero residual, loss can diverge downward as v→0; a variance floor prevents this.",
              ],
            ],
            "Hold a squared residual at 16 and derive the optimal predicted variance. Then repeat for a residual of zero.",
            [
              question(
                "1",
                "If Y=3X+X²ε and Var(ε)=2 independently of X, what is Var(Y | X=−2)?",
                ["8", "16", "32", "36"],
                2,
                "The random part is 4ε after conditioning. Its variance is 4²×2=32.",
              ),
              question(
                "2",
                "After minimizing over μ, why does v=Var(Y | x)>0 give a minimum?",
                [
                  "The log term is constant in v.",
                  "The loss is globally linear in v.",
                  "The derivative is negative below that value and positive above it.",
                  "The squared residual vanishes for every observation.",
                ],
                2,
                "The derivative has the sign of v−Var(Y | x) after profiling out μ.",
              ),
              question(
                "2",
                "If a Gaussian model fits an observation exactly, what happens to its NLL as predicted variance approaches zero?",
                [
                  "It approaches zero.",
                  "It goes to −∞.",
                  "It goes to +∞.",
                  "It stays constant.",
                ],
                1,
                "The residual term is zero; ½ ln v decreases without bound.",
              ),
            ],
          ),
        ],
      },
      {
        name: "3. Optimization",
        lessons: [
          unit(
            "gradient-descent",
            "Gradient descent and curvature",
            "Compute updates and prove when a quadratic converges.",
            [
              [
                "Choosing a descent direction",
                "First-order Taylor expansion gives J(θ−ηg)≈J(θ)−η‖g‖² for g=∇J. This is local: a large step can overshoot. For J(w)=aw² with a>0, the exact multiplier is r=1−2aη. Convergence requires |r|<1; r<0 alternates signs.",
              ],
              [
                "Hessian and conditioning",
                "The Hessian collects second partial derivatives. At stationary points, positive/negative definite Hessians indicate strict local minima/maxima, mixed signs indicate saddles, and zero eigenvalues can be inconclusive. In a positive-definite quadratic each eigenmode contracts iff 0<η<2/λ_max(H). A large condition number means the steepest direction limits steps while shallow directions move slowly.",
              ],
              [
                "Linear regression by hand",
                "For ŷ=wx+b and e=ŷ−y, MSE gradients are (2/n)Σex and (2/n)Σe. Evaluate both gradients before updating either parameter. Standardize with training statistics only; scaling can improve conditioning but does not remove collinearity.",
              ],
            ],
            "For J=w₁²+25w₂², find a step that eliminates w₂ in one iteration and compute the multiplier for w₁.",
            [
              question(
                "1",
                "For J(w)=5w² and η=.15, what happens to a nonzero starting value?",
                [
                  "Same-side convergence",
                  "Oscillatory convergence",
                  "Persistent oscillation",
                  "Oscillatory divergence",
                ],
                1,
                "r=1−10(.15)=−0.5, so the iterates alternate while contracting.",
              ),
              question(
                "2",
                "Which argument proves convergence for every start in a positive-definite quadratic?",
                [
                  "Bound η using the smallest eigenvalue only.",
                  "Require every multiplier to be identical.",
                  "A positive learning rate is enough because −g is a descent direction.",
                  "Diagonalize H and require |1−ηλᵢ|<1 in every direction.",
                ],
                3,
                "Each eigenmode updates independently with multiplier 1−ηλᵢ. The tightest upper bound is 2/λ_max.",
              ),
              question(
                "3",
                "Starting at w=b=0, what is the simultaneous MSE update at η=.1?",
                ["(1.1,.6)", "(.55,.3)", "(−1.1,−.6)", "(1.1,.27)"],
                0,
                "Gradients are −1−10=−11 and −1−5=−6, so (w,b) becomes (1.1,.6).",
                {
                  caption: "Training samples",
                  columns: ["x", "y"],
                  rows: [
                    ["1", "1"],
                    ["2", "5"],
                  ],
                },
              ),
            ],
          ),
          unit(
            "stochastic",
            "Stochastic and mini-batch gradients",
            "Reason about sampling, variance, and SGD near an optimum.",
            [
              [
                "Unbiasedness at fixed parameters",
                "If I is uniform, E[g_I]=ΣP(I=i)g_i is the full empirical gradient. A batch mean remains unbiased by linearity whenever each draw is marginally uniform; independence is not required for the mean. Random reshuffling during successive updates has conditional dependencies.",
              ],
              [
                "Variance and steps",
                "With independent replacement draws, Var(g_B)=σ²/m and SD=σ/√m. Without replacement multiply that variance by (n−m)/(n−1) for n>1 and population variance with denominator n. With a partial final batch, E epochs require E×ceil(n/m) updates.",
              ],
              [
                "Noise at a stationary point",
                "The full gradient can be zero while individual gradients are nonzero. SGD may keep moving; smaller steps reduce fluctuations. Classical diminishing-step conditions include Ση=∞ and Ση²<∞ alongside assumptions on the problem and sampling.",
              ],
            ],
            "For targets 0 and 10, find the best constant under MSE and the two individual gradients at that point.",
            [
              question(
                "1",
                "What is required to prove a mini-batch gradient mean is unbiased at fixed θ?",
                [
                  "The batch is at least half the dataset.",
                  "The samples are mutually independent.",
                  "Every draw has the appropriate uniform marginal; linearity then applies.",
                  "The individual gradients are all equal.",
                ],
                2,
                "Dependence changes covariance terms, not the sum of marginal expectations.",
              ),
              question(
                "2",
                "For n=8, m=4, population gradient variance 16, what is the batch-mean variance without replacement?",
                ["4", "16/7", "8", "4/7"],
                1,
                "16/4 × (8−4)/(8−1) = 16/7.",
              ),
              question(
                "2",
                "There are 103 observations, batch size 20, and 4 epochs. How many updates retain the partial batches?",
                ["20", "21", "23", "24"],
                3,
                "Each epoch has 6 updates, including the final batch of 3.",
              ),
            ],
          ),
        ],
      },
      {
        name: "4. Bias, variance, and generalization",
        lessons: [
          unit(
            "generalization",
            "Bias–variance and learning curves",
            "Derive expected test MSE and diagnose fit from learning curves.",
            [
              [
                "The two disappearing cross terms",
                "At a fixed x let D vary over training samples and f̄(x)=E_D[f̂_D(x)]. Expand (Y−f̂_D)² after substituting Y=f*(x)+ε. The noise term separates if E[ε | D,x]=0. Then expand f̂_D−f* as (f̂_D−f̄)+(f̄−f*). The centered first term has expectation zero, leaving model variance, squared bias, and conditional noise variance.",
              ],
              [
                "Reading learning curves",
                "Plot train and validation error against the number of training observations. A persistent gap that narrows with more data suggests estimation variance under comparable splits. Curves plateauing high suggest underfitting, optimization trouble, or a high noise floor. A small gap alone does not mean good predictions.",
              ],
              [
                "What changes the error?",
                "More independent training observations can reduce estimation variance; increasing batch size on the same data reduces gradient noise, a different quantity. Regularization can trade higher bias for lower variance. Extra informative features can lower the conditional noise floor.",
              ],
            ],
            "Compute the expected MSE for equally probable fitted predictions 2, 6, 10, true conditional mean 7, and noise variance 4.",
            [
              question(
                "1",
                "Why does E_D[(f̂_D−f̄)(f̄−f*)] vanish at fixed x?",
                [
                  "f̂_D is nonrandom.",
                  "The two factors are equal.",
                  "f̄−f*=0 for every estimator.",
                  "f̄−f* is fixed and E_D[f̂_D−f̄]=0.",
                ],
                3,
                "This cancellation uses centering over training datasets, separate from the test-noise assumption.",
              ),
              question(
                "1",
                "At fixed x, three equally likely predictions are 2, 4, 6. The true mean is 5 and noise variance 2. What is the expected MSE?",
                ["17/3", "11/3", "5", "8/3"],
                0,
                "Bias²=1, variance=(4+0+4)/3=8/3, noise=2. The sum is 17/3.",
              ),
              question(
                "2",
                "Given comparable splits, what should you try first based on these learning curves?",
                [
                  "Increase the SGD batch size to add new information.",
                  "Collect more representative training data; validation is still improving as the gap narrows.",
                  "Increase complexity because training error is high.",
                  "Conclude the last point measures irreducible error.",
                ],
                1,
                "Validation improves markedly as the dataset grows while training error is low. The plot suggests, but does not prove, a variance problem.",
                {
                  caption: "Illustrative learning curves",
                  xLabel: "Training examples",
                  yLabel: "Mean squared error",
                  x: [100, 200, 400, 800],
                  series: [
                    { label: "Training", values: [2, 3, 3.5, 4] },
                    { label: "Validation", values: [14, 11, 8, 6] },
                  ],
                },
              ),
            ],
          ),
        ],
      },
      {
        name: "5. Regularization and evaluation",
        lessons: [
          unit(
            "regularization",
            "Shrinkage, sparsity, and MAP",
            "Derive L1 and L2 solutions, and connect priors to penalties.",
            [
              [
                "L2 shrinkage and L1 soft thresholding",
                "For (w−a)²+λw², differentiate to get w*=a/(1+λ). For (w−a)²+λ|w|, solve on each half-line and check the case. Zero is optimal if the left derivative is ≤0 and the right derivative ≥0, yielding w*=sign(a)·max(|a|−λ/2,0). L1 corners can encourage sparsity; elastic net adds both penalties and can stabilize correlated predictors.",
              ],
              [
                "MAP and the loss convention",
                "MAP minimizes negative log-likelihood plus negative log-prior; evidence is constant in the parameters. Gaussian priors give L2; Laplace priors give L1. With Gaussian observation variance σ² and Gaussian prior variance τ², scaling the full objective by 2σ²/n gives MSE + σ²/(nτ²)‖w‖². For Laplace scale s the mean-loss L1 coefficient is 2σ²/(ns).",
              ],
              [
                "Other regularizers",
                "Early stopping selects the best validation checkpoint and uses patience before stopping. Other methods include suitable data augmentation, dropout during training, and parameter sharing. Validation chooses strength and checkpoint; final test data do not.",
              ],
            ],
            "For a=−4, derive the L1 solution from the negative branch and check the cutoff for zero.",
            [
              question(
                "1",
                "For J=(w+5)²+6|w|, what is the minimizer?",
                ["−8", "0", "−2", "−5/7"],
                2,
                "The negative branch solves 2(w+5)−6=0, giving −2; zero requires λ≥10.",
              ),
              question(
                "2",
                "Under fixed Gaussian noise σ²=9, n=100, and prior variance τ²=.25, what is λ when using MSE + λ‖w‖²?",
                ["0.36", "0.09", "36", "0.18"],
                0,
                "Scale the summed Gaussian NLL and Gaussian log-prior together. λ=9/(100×.25)=.36.",
              ),
              question(
                "3",
                "Which checkpoint should be retained when validation losses at epochs 5, 10, 15, 20 are 9, 5, 4, 6 while training loss decreases throughout?",
                ["Epoch 5", "Epoch 10", "Epoch 20", "Epoch 15"],
                3,
                "Epoch 15 minimizes observed validation loss; training loss does not decide the checkpoint.",
              ),
            ],
          ),
          unit(
            "validation",
            "Validation, model selection, and nested CV",
            "Separate fitting, selection, and independent evaluation.",
            [
              [
                "Training, validation, test",
                "Fit θ on training data, select hyperparameters or thresholds on validation, and reserve test for independent evaluation. Preprocessing and feature selection belong inside every training fold. Test feedback used for further development turns the test set into validation.",
              ],
              [
                "Cross-validation and search",
                "K folds require K fits per candidate. Weight fold losses by validation size to estimate mean loss per observation when folds differ in size. Use stratification for class proportions, groups for entities, and time splits for chronology. Grid enumerates a product, random samples configurations, and Bayesian optimization uses a surrogate and acquisition rule.",
              ],
              [
                "Nested CV",
                "Inner folds select hyperparameters using only outer training data; refit the selected configuration on that outer training set before scoring the untouched outer fold. Outer scores estimate the selection procedure, not one fixed candidate. Overlapping training sets invalidate naive independent-fold uncertainty estimates.",
              ],
            ],
            "Sketch every fit needed for three outer folds, two inner folds, and four hyperparameter settings.",
            [
              question(
                "2",
                "Validation folds of size 20, 30, and 50 have mean losses 4, 2, and 1. What is the pooled per-observation loss?",
                ["7/3", "1.9", "2.1", "1.5"],
                1,
                "Weighted sum is 80+60+50=190, divided by 100.",
              ),
              question(
                "3",
                "How many fits are needed for 4 outer folds, 3 inner folds, and 10 candidates, including each outer refit but no final deployment fit?",
                ["120", "130", "124", "44"],
                2,
                "Each outer run needs 30 inner fits plus one refit, totaling 124.",
              ),
              question(
                "1",
                "How should scaling be handled during nested CV?",
                [
                  "Fit the scaler separately on the training subset for each fit, then apply it unchanged to that fit’s held-out data.",
                  "Fit the scaler once on the entire dataset.",
                  "Fit separate scalers on each held-out split.",
                  "Scale globally before splitting because no labels are used.",
                ],
                0,
                "Holding out labels alone is insufficient; global feature statistics still expose held-out information.",
              ),
            ],
          ),
          unit(
            "time-series",
            "Time-ordered evaluation and multiple testing",
            "Audit feature and label availability, and account for selection across many trials.",
            [
              [
                "Walk-forward evaluation",
                "Train on history, evaluate on the next block, advance, and repeat. Expanding windows retain history; rolling or exponentially weighted windows can adapt to drift at a variance cost. Exponential weights aᵢ=exp[−γ(T−tᵢ)] give normalized loss ΣaᵢLᵢ/Σaᵢ.",
              ],
              [
                "Purging and embargo",
                "A forward label may use data beyond the nominal observation time. If validation starts at T and a label at t uses information through t+H, a conservative rule is t+H<T. Purging removes overlaps; embargo excludes extra nearby observations based on residual dependence or feature availability.",
              ],
              [
                "Multiplicity",
                "For m true nulls tested at level α, E[FP]=mα by linearity. With independence, P(any FP)=1−(1−α)ᵐ. Use independent replication or a suitable correction; Bonferroni controls familywise error by testing at α/m. Economic performance also requires realistic execution and costs.",
              ],
            ],
            "Specify a split for a forecast made at time t whose label is only known at t+10. Draw the training eligibility boundary.",
            [
              question(
                "2",
                "Validation starts at 100. Under the strict eligibility rule, which rows can be used for training?",
                ["A and B", "B only", "A and C", "A only"],
                3,
                "A ends at 99; B ends at 100 and C at 101. Both fail the strict boundary.",
                {
                  caption: "Information intervals",
                  columns: ["Row", "Prediction time", "Label known at"],
                  rows: [
                    ["A", "90", "99"],
                    ["B", "91", "100"],
                    ["C", "92", "101"],
                  ],
                },
              ),
              question(
                "3",
                "For 40 true null tests at .05 each, what holds without assuming independence?",
                [
                  "The expected false-positive count is 2.",
                  "The probability of any false positive is exactly 1−.95⁴⁰.",
                  "At least two false positives are guaranteed.",
                  "The expected count cannot be determined.",
                ],
                0,
                "Sum the 40 marginal false-positive probabilities. The displayed familywise formula would need independence.",
              ),
              question(
                "1",
                "When might a rolling history beat an expanding history?",
                [
                  "When look-ahead is intentional.",
                  "When older observations describe a different regime and add more bias than they remove variance.",
                  "When the rolling window always has more observations.",
                  "When the test set is used to choose a window after every result.",
                ],
                1,
                "A recent window may better represent the target regime; verify the trade-off through walk-forward validation.",
              ),
            ],
          ),
          unit(
            "threshold-metrics",
            "Regression and threshold metrics",
            "Compute regression scores and evaluate a classifier at a fixed threshold.",
            [
              [
                "Regression",
                "MSE is mean squared residual, RMSE is its square root in target units, and MAE is mean absolute residual. R²=1−RSS/TSS where TSS uses the mean of actual evaluation targets. R² can be negative; constant targets require special handling. A deployable baseline must be fit on available history.",
              ],
              [
                "Threshold classification",
                "Precision=TP/(TP+FP); recall=TP/(TP+FN); FPR=FP/(FP+TN); specificity=1−FPR; F1=2TP/(2TP+FP+FN). Fβ=(1+β²)PR/(β²P+R) emphasizes recall for β>1. Lowering the threshold cannot decrease recall or FPR, but precision need not be monotonic.",
              ],
            ],
            "Construct a confusion matrix where accuracy exceeds 95% but recall is zero. Explain why accuracy is not enough.",
            [
              question(
                "1",
                "What are MSE and R² when actual values are [1,3,5] and predictions are [2,3,2]?",
                [
                  "10/3 and −1/4",
                  "10/3 and 1/4",
                  "10 and −1/4",
                  "5/3 and −1/4",
                ],
                0,
                "RSS=1+0+9=10, TSS=4+0+4=8, so R²=1−10/8=−1/4.",
              ),
              question(
                "2",
                "What are precision and F1 for the matrix?",
                [".75 and 6/11", ".6 and 2/3", ".6 and 6/11", ".75 and 2/3"],
                3,
                "Precision=30/(30+10)=.75; F1=60/(60+10+20)=2/3.",
                {
                  caption: "Confusion matrix",
                  columns: [
                    "Actual",
                    "Predicted positive",
                    "Predicted negative",
                  ],
                  rows: [
                    ["Positive", "30", "20"],
                    ["Negative", "10", "140"],
                  ],
                },
              ),
              question(
                "2",
                "Which claim is guaranteed when the positive-score threshold is lowered on a fixed sample?",
                [
                  "Precision increases.",
                  "Both recall and FPR can only increase or stay unchanged.",
                  "Accuracy cannot decrease.",
                  "F1 cannot decrease.",
                ],
                1,
                "Lowering the cut adds predicted positives without removing any. It can add true positives, false positives, or both.",
              ),
            ],
          ),
          unit(
            "probability-metrics",
            "Ranking, calibration, and decisions",
            "Tell apart ranking quality, probability quality, and decision cost.",
            [
              [
                "ROC and precision–recall",
                "ROC plots FPR against TPR as the threshold moves. ROC-AUC is P(s⁺>s⁻)+½P(tie). PR plots recall against precision, with a no-skill precision baseline equal to prevalence π. Precision = TPR·π/[TPR·π+FPR·(1−π)]. Average precision and trapezoidal PR area are different summaries.",
              ],
              [
                "Calibration and proper scores",
                "Calibration means the event occurs at rate p among predictions of p. Reliability diagrams compare mean predictions with observed rates per bin. Brier is mean (p−y)²; BCE and Brier measure overall probability quality. Strictly increasing score transforms preserve ROC-AUC but can alter calibration. Fit calibrators on suitable held-out data.",
              ],
              [
                "Cost-sensitive decisions",
                "Positive decisions cost C_FP(1−p) in expectation, negatives cost C_FN p, assuming correct decisions have zero cost and p is the true probability. Choose positive if p≥C_FP/(C_FP+C_FN). To optimize hard F1, fit probabilities with a smooth loss and choose the threshold on validation.",
              ],
            ],
            "Derive the cost threshold by comparing the two expected costs, then explain how miscalibration can undermine it.",
            [
              question(
                "1",
                "Positive scores are [.9,.4] and negatives [.4,.3,.2]. What is ROC-AUC?",
                ["5/6", "11/12", "1", "2/3"],
                1,
                "Across six pairs there are five wins and one tie. The tie counts half: 5.5/6=11/12.",
              ),
              question(
                "2",
                "Which plotted bin is overconfident by the largest amount?",
                ["Prediction .2", "Prediction .5", "Prediction .8", "None"],
                2,
                "At .8 the observed rate is .55, a .25 overprediction. The .5 bin is underconfident and .2 is only .05 over.",
                {
                  caption: "Illustrative reliability curve",
                  xLabel: "Mean predicted probability",
                  yLabel: "Observed positive fraction",
                  x: [0.2, 0.5, 0.8],
                  series: [
                    { label: "Observed", values: [0.15, 0.55, 0.55] },
                    { label: "Perfect calibration", values: [0.2, 0.5, 0.8] },
                  ],
                },
              ),
              question(
                "3",
                "With C_FP=3 and C_FN=12, which action has lower expected cost at calibrated p=.24?",
                [
                  "Predict negative; .24<.5.",
                  "Predict negative; the threshold is .8.",
                  "The actions tie.",
                  "Predict positive; 2.28 is less than 2.88.",
                ],
                3,
                "The threshold is .2; positive costs 3×.76=2.28 and negative costs 12×.24=2.88.",
              ),
            ],
          ),
        ],
      },
    ] satisfies CourseModule[],
  },
];

export function lessonPhase(id: string) {
  return mlPhases.find((phase) =>
    phase.modules.some((module) =>
      module.lessons.some((lesson) => lesson.id === id),
    ),
  );
}

export const mlModules = mlPhases.flatMap((phase) => phase.modules);
export const mlLessons = mlModules.flatMap((module) => module.lessons);
