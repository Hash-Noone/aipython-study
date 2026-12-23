import { chapter, file, section as s } from './defineChapter'

export const chapters7to12 = [
  chapter(7, 'supervised-machine-learning', 'Supervised Machine Learning', 155, 220,
    'Start with feature representations, target values and losses, and establish a no-input baseline. Compare Naive Bayes, trees and linear predictors using held-out error, then move to ratings, learned embeddings and stagewise boosting.',
    [
      s('7.1', 'Representations of Data and Predictions', 156, 'Represent examples with feature functions and targets, and evaluate error with a loss suited to the output.', 'Keep test data separate from fitting.', 'Transform raw values into useful features without leaking targets or test information.'),
      s('7.2', 'Generic Learner Interface', 169, 'The Learner and Predict abstractions separate model fitting from application to a new example.', 'Swap algorithms without rewriting downstream evaluation.', 'A predictor should not need the unknown target to make a prediction.'),
      s('7.3', 'Learning With No Input Features', 170, 'Fit a constant from the training targets to establish a baseline.', 'The mode minimizes zero-one loss.', 'The mean minimizes summed squared error.'),
      s('7.4', 'Naive Bayes', 174, 'Score a class using its prior and the conditional probabilities of the observed features.', 'The model assumes conditional independence given the class.', 'Normalize the scores when reporting class probabilities. The demo uses [math.prod()](https://docs.python.org/3/library/math.html#math.prod) to multiply the conditional estimates.'),
      s('7.5', 'Decision Tree Learning', 176, 'Grow a tree by partitioning examples on feature tests and fitting predictors at leaves.', 'Prefer a split that improves the selected loss.', 'Stopping and pruning limit how closely the tree fits noise.'),
      s('7.6', 'k-fold Cross Validation and Parameter Tuning', 181, 'Rotate held-out folds and aggregate errors to compare model settings.', 'Each example serves as validation once in a k-fold run.', 'Keep a separate test set if folds are used to select settings.'),
      s('7.7', 'Linear Regression and Classification', 184, 'Linear predictors compute a weighted combination of features; classification changes how it is mapped to outputs.', 'An intercept can be modeled as the weight on a constant feature.', 'A sigmoid turns a binary score into a probability.'),
      s('7.8', 'Rating Data', 191, 'User and item IDs index sparse observations whose targets can be numeric, binary or categorical.', 'A missing rating is not a zero rating.', 'Choose a target representation and loss that match the task.'),
      s('7.9', 'Feature / Embedding Learning', 203, 'Learn a compact vector representation from examples rather than hand-coding every feature.', 'User and item vectors can encode interactions through a dot product.', 'Inspect learned coordinates and predictions rather than interpreting a coordinate in isolation.'),
      s('7.10', 'Boosting', 216, 'Build an additive model by fitting successive weak predictors against what the current model misses.', 'Gradient boosting fits negative loss gradients.', 'For squared error the next target is proportional to the residual.'),
    ],
    [file('naive_bayes.py', 'Bernoulli Naive Bayes', 'Train on binary signals and normalize conditional-independence scores.', `
from math import prod

class NaiveBayes:
    def __init__(self, rows):
        self.rows = rows
        self.labels = sorted({label for _, label in rows})

    def predict(self, features):
        scores = {}
        for label in self.labels:
            group = [row for row, target in self.rows if target == label]
            estimates = [(sum(row[i] == value for row in group) + 1)
                         / (len(group) + 2) for i, value in enumerate(features)]
            scores[label] = len(group) / len(self.rows) * prod(estimates)
        norm = sum(scores.values())
        return {label: score / norm for label, score in scores.items()}

examples = [((1, 1), "yes"), ((1, 0), "yes"),
            ((0, 0), "no"), ((0, 1), "no")]
posterior = NaiveBayes(examples).predict((1, 1))
print(posterior)
assert posterior == {"no": 0.25, "yes": 0.75}
`)],
    [
      ['7.1', 'concept', 'Why avoid using final test examples when fitting a predictor?', ['Training would become slower', 'Test error should estimate performance on unseen data', 'Labels would become invalid Python', 'A test fold must be larger than training data'], 1, 'Using test data to fit or select a model compromises its role as an independent evaluation.'],
      ['7.3', 'code-output', 'What constant prediction does squared loss favor here?', ['1.0', '9.0', '3.0', '4.0'], 3, 'The squared-loss optimum for a constant is the mean: (1 + 2 + 9) / 3.', 'targets = [1, 2, 9]\nprint(sum(targets) / len(targets))'],
      ['7.4', 'mcq', 'What independence does Naive Bayes assume?', ['The features are independent given the class', 'The class is independent of its features', 'All classes have equal prior probability', 'Every training example has the same features'], 0, 'Conditioning on a class allows the likelihood to factor into per-feature likelihoods.'],
      ['7.6', 'concept', 'How often is each example held out in standard five-fold cross-validation?', ['Never', 'Five times', 'Once', 'Four times'], 2, 'The five folds partition the data and each serves as validation once.'],
      ['7.10', 'code-output', 'What squared-error residuals should the next learner try to predict?', ['[-2, 1]', '[2, -1]', '[4, 1]', '[6, 9]'], 1, 'Subtract each current prediction from its target: 4−2=2 and 4−5=−1.', 'targets = [4, 4]\npredictions = [2, 5]\nprint([y - pred for y, pred in zip(targets, predictions)])'],
    ]),
  chapter(8, 'neural-networks', 'Neural Networks and Deep Learning', 221, 256,
    'Build a network from layers that compute activations forward and propagate derivatives backward. Select an optimizer and inspect validation performance. The second half applies these ideas to text: learn tokens, count bigrams, and predict from longer embedded contexts.',
    [
      s('8.1', 'Layers', 221, 'Dense affine layers and nonlinear activations expose forward and backward operations.', 'A linear layer applies weights plus biases.', 'ReLU masks negative activations and their derivatives; the demo uses [max()](https://docs.python.org/3/library/functions.html#max) to clamp the activation at zero.'),
      s('8.2', 'Feedforward Networks', 225, 'Sequential layers transform inputs into predictions, then pass loss gradients in reverse order.', 'Cache forward values needed by the backward computation.', 'Mini-batches aggregate gradient estimates across examples.'),
      s('8.3', 'Optimizers', 227, 'SGD uses recent gradients, momentum accumulates a direction, and RMS-Prop adapts scales using squared gradients.', 'An optimizer manages the update rule separately from model structure.', 'Learning rate controls update magnitude.'),
      s('8.4', 'Dropout', 230, 'Randomly remove activations during training to reduce co-adaptation.', 'A training mask determines which units receive gradient.', 'Evaluation handles activations without randomly dropping units.'),
      s('8.5', 'Examples', 230, 'Example architectures make it possible to isolate effects of layer depth and width.', 'Choose an output layer and loss together.', 'Compare against a simpler architecture under the same data split.'),
      s('8.6', 'Plotting Performance', 232, 'Plot training and validation losses with a tool such as [Matplotlib](https://matplotlib.org/stable/users/explain/quick_start.html) to compare architectures and optimizers.', 'A widening gap can signal overfitting.', 'Validation curves can guide early stopping.'),
      s('8.7', 'Language Tokenizer', 236, 'Learn repeated adjacent token merges and convert text into token ID sequences.', 'A token need not correspond to a whole word.', 'Apply learned merges consistently during later encoding.'),
      s('8.8', 'Bigram with Empirical Probabilities', 243, 'Estimate the next-token distribution from pairs counted in the corpus.', 'Normalize counts separately for each preceding token. [collections.Counter](https://docs.python.org/3/library/collections.html#collections.Counter) can tally adjacent token pairs.', 'This baseline ignores context earlier than the previous token.'),
      s('8.9', 'N-Grams with token embeddings', 245, 'Learn vectors for input tokens and combine those vectors to predict the token after a context window.', 'Context order can be retained by concatenating embeddings.', 'The output distribution ranges over the vocabulary.'),
    ],
    [file('linear_network.py', 'Backpropagation in a tiny network', 'Train two affine layers with a ReLU hidden unit on a one-example regression task.', `
def predict(x, w, b, v, c):
    hidden = max(0.0, w*x + b)
    return v*hidden + c

x, target = 1.0, 2.0
w, b, v, c = 0.5, 0.0, 1.0, 0.0
initial_error = abs(predict(x, w, b, v, c) - target)
for _ in range(30):
    pre = w*x + b
    hidden = max(0.0, pre)
    error = v*hidden + c - target
    hidden_gradient = error * v * (pre > 0)
    dw, db, dv, dc = hidden_gradient*x, hidden_gradient, error*hidden, error
    w, b, v, c = (w - 0.1*dw, b - 0.1*db, v - 0.1*dv, c - 0.1*dc)
prediction = predict(x, w, b, v, c)
print(f"prediction={prediction:.4f}, target={target}")
assert abs(prediction - target) < initial_error
`)],
    [
      ['8.1', 'code-output', 'Which activations survive ReLU?', ['[-2, 0, 3]', '[0, 0, 3]', '[2, 0, 3]', '[0, 0, 0]'], 1, 'ReLU clips negative inputs to zero; zero and positive values are unchanged.', 'print([max(0, z) for z in [-2, 0, 3]])'],
      ['8.2', 'concept', 'In what order does backpropagation visit feedforward layers?', ['The same order as the forward pass', 'Alphabetical order', 'Only the first layer', 'Reverse order from the loss toward the input'], 3, 'A layer’s input gradient is the upstream signal for the preceding layer.'],
      ['8.3', 'mcq', 'What does RMS-Prop track to scale parameter updates?', ['The running average of squared gradients', 'Only the sign of the final output', 'The training set size per unit', 'An exact Hessian matrix'], 0, 'Recent squared gradients provide a per-parameter scale for updates.'],
      ['8.7', 'concept', 'What motivates the next merge in a frequency-based tokenizer?', ['Longest dictionary word', 'Least frequent token', 'A frequently occurring adjacent token pair', 'The target loss for a neural network'], 2, 'Byte-pair encoding repeatedly combines a frequent adjacent pair into a new token.'],
      ['8.8', 'code-output', 'What probability does the bigram estimate assign to "b" after "a"?', ['0.25', '0.5', '0.75', '1.0'], 2, 'Three of the four recorded successors of a are b.', 'after_a = {"b": 3, "c": 1}\nprint(after_a["b"] / sum(after_a.values()))'],
    ]),
  chapter(9, 'reasoning-with-uncertainty', 'Reasoning with Uncertainty', 257, 312,
    'Represent a joint distribution compactly with variables, factors and conditional mechanisms. Compute posteriors with enumeration, recursive conditioning, variable elimination or sampling. Extend the same operations through time with hidden Markov and dynamic belief networks.',
    [
      s('9.1', 'Representing Probabilistic Models', 257, 'Discrete random variables define domains over which the joint model assigns probability mass.', 'An assignment maps variables to domain values.', 'Evidence fixes a subset of those values.'),
      s('9.2', 'Representing Factors', 257, 'A factor is a function of an assignment restricted to its scope.', 'Factors may be multiplied even if their scopes differ.', 'An intermediate factor need not be normalized.'),
      s('9.3', 'Conditional Probability Distributions', 259, 'Represent conditional probabilities with tables, decision trees, logistic rules or noisy-or mechanisms.', 'A CPD is normalized across child values for each parent assignment.', 'Structured CPDs can share parameters across assignments.'),
      s('9.4', 'Graphical Models', 264, 'A belief network uses a directed acyclic graph and local CPDs to factor a joint distribution.', 'Parent edges reveal which local terms depend on which variables.', 'Examples include sprinkler and diagnosis networks.'),
      s('9.5', 'Inference Methods', 272, 'A shared query interface takes evidence and returns a posterior distribution for a variable.', 'Normalize after computing evidence-compatible mass.', 'Posterior visualization helps explain changes under evidence.'),
      s('9.6', 'Naive Search', 275, 'Enumerate complete assignments consistent with evidence and aggregate their joint weights.', 'Renormalize query weights by their total mass.', 'The number of assignments can grow exponentially. [itertools.product()](https://docs.python.org/3/library/itertools.html#itertools.product) can enumerate combinations of domain values.'),
      s('9.7', 'Recursive Conditioning', 276, 'Condition on a selected variable, recurse on its values and aggregate the results.', 'Evidence can split a factor graph into independent components.', 'Caching repeated subproblems can save work.'),
      s('9.8', 'Variable Elimination', 280, 'Multiply the factors that mention a hidden variable, then sum it out.', 'Restrict observed variables before elimination.', 'Elimination order changes intermediate factor sizes. In the demo, [dict.fromkeys()](https://docs.python.org/3/library/stdtypes.html#dict.fromkeys) removes repeated variables while keeping their order.'),
      s('9.9', 'Stochastic Simulation', 284, 'Approximate posterior probabilities with samples or weighted samples.', 'Rejection discards inconsistent samples; likelihood weighting fixes evidence and weights it.', 'Particle filtering resamples weighted trajectories, while Gibbs updates variables from conditionals.'),
      s('9.10', 'Hidden Markov Models', 295, 'Track a hidden state with transition probabilities and observation likelihoods.', 'Predict with the transition model, then update using the likelihood.', 'Localization uses sensor evidence to refine a belief over positions.'),
      s('9.11', 'Dynamic Belief Networks', 305, 'A repeating graph represents within-slice and cross-slice dependencies, often among several state features.', 'Unrolling duplicates the temporal template for chosen time steps.', 'Filtering marginalizes old variables while retaining the current belief.'),
    ],
    [file('variable_elimination.py', 'Eliminate a hidden variable', 'Use pairwise factor multiplication and summation to infer rain from wet grass.', `
from itertools import product

def eliminate(factors, hidden):
    involved = [(scope, table) for scope, table in factors if hidden in scope]
    others = [(scope, table) for scope, table in factors if hidden not in scope]
    scope = tuple(dict.fromkeys(v for old_scope, _ in involved for v in old_scope if v != hidden))
    table = {}
    for row in product((False, True), repeat=len(scope)):
        assignment = dict(zip(scope, row))
        total = 0.0
        for value in (False, True):
            assignment[hidden] = value
            mass = 1.0
            for old_scope, old_table in involved:
                mass *= old_table[tuple(assignment[v] for v in old_scope)]
            total += mass
        table[row] = total
    return others + [(scope, table)]

prior_rain = (("rain",), {(False,): 0.8, (True,): 0.2})
prior_sprinkler = (("sprinkler",), {(False,): 0.7, (True,): 0.3})
wet_evidence = (("rain", "sprinkler"), {
    (False, False): 0.0, (False, True): 0.8,
    (True, False): 0.9, (True, True): 0.98,
})
_, (_, wet_given_rain) = eliminate([prior_rain, prior_sprinkler, wet_evidence], "sprinkler")
joint = {row: likelihood * prior_rain[1][row] for row, likelihood in wet_given_rain.items()}
answer = joint[(True,)] / sum(joint.values())
print(f"P(rain | wet) = {answer:.3f}")
assert 0.48 < answer < 0.50
`)],
    [
      ['9.2', 'concept', 'Must an intermediate factor produced during variable elimination sum to one?', ['Yes, for any scope', 'Only if it contains evidence', 'No, it may represent unnormalized weights', 'Only when there are two variables'], 2, 'General factors are functions of assignments, not necessarily probability distributions.'],
      ['9.3', 'mcq', 'What must sum to one in a CPD for a binary child?', ['The two child probabilities for each fixed parent assignment', 'Every cell in the entire table', 'The prior across all parents jointly with each fixed child', 'The weights over elimination orders'], 0, 'Each fixed parent assignment determines a normalized distribution over the child.'],
      ['9.8', 'code-output', 'What mass remains for this query value after eliminating a binary hidden variable?', ['0.06', '0.32', '0.04', '0.38'], 3, 'Elimination adds 0.2×0.3 and 0.8×0.4 to get 0.38.', 'weights = [0.2*0.3, 0.8*0.4]\nprint(round(sum(weights), 2))'],
      ['9.9', 'concept', 'How does likelihood weighting treat observed variables?', ['Erase all evidence', 'Fix them to the observed values and multiply in their likelihood', 'Sample them and keep only contradictory samples', 'Assign all samples equal weights regardless of observations'], 1, 'Likelihood weighting avoids rejection by fixing evidence and recording how likely it was in each sample.'],
      ['9.10', 'mcq', 'What happens first in one HMM filter prediction-and-update cycle?', ['Condition on the new observation', 'Delete the previous belief', 'Propagate the previous belief through transitions', 'Choose the most likely state permanently'], 2, 'First predict the current state distribution from the previous belief; then incorporate the current observation.'],
    ]),
  chapter(10, 'learning-with-uncertainty', 'Learning with Uncertainty', 313, 328,
    'Update an uncertain coin bias with Bayesian learning, cluster unlabeled points by distance, and assign observations probabilistically to mixture components with expectation maximization. The examples expose the roles of evidence, initialization and latent membership.',
    [
      s('10.1', 'Bayesian Learning', 313, 'The Beta prior and coin toss observations yield a Beta posterior for the unknown heads probability.', 'A head adds to the first shape parameter; a tail adds to the second.', 'The posterior predictive probability averages over uncertainty in the parameter.'),
      s('10.2', 'K-means', 317, 'Alternate hard assignments to the nearest center with updates to cluster means.', 'The optimization minimizes within-cluster squared distances.', 'Different starting centers can produce different solutions. The demo uses [math.dist()](https://docs.python.org/3/library/math.html#math.dist) to compare a point with each center.'),
      s('10.3', 'EM', 322, 'The expectation step computes soft assignments; the maximization step uses them to refit mixture parameters.', 'Responsibilities sum to one over components for each example.', 'The final likelihood can depend on initialization.'),
    ],
    [file('k_means.py', 'Lloyd updates for k-means', 'Assign points to the closest mean and update centers until the assignments stabilize.', `
from math import dist

def k_means(points, centers):
    for _ in range(100):
        groups = [[] for _ in centers]
        for point in points:
            nearest = min(range(len(centers)), key=lambda i: dist(point, centers[i]))
            groups[nearest].append(point)
        updated = [
            tuple(sum(axis) / len(group) for axis in zip(*group)) if group else center
            for group, center in zip(groups, centers)
        ]
        if updated == centers:
            return centers
        centers = updated
    return centers

points = [(0, 0), (0, 2), (8, 8), (10, 8)]
answer = k_means(points, [(0, 0), (8, 8)])
print(answer)
assert answer == [(0.0, 1.0), (9.0, 8.0)]
`)],
    [
      ['10.1', 'concept', 'What is the posterior after two heads and one tail with a Beta(1,1) prior?', ['Beta(2,1)', 'Beta(3,2)', 'Beta(2,3)', 'Beta(1,1)'], 1, 'Add heads to alpha and tails to beta, yielding (1+2, 1+1).'],
      ['10.1', 'code-output', 'What predictive head probability is printed?', ['0.4', '0.5', '0.8', '0.6'], 3, 'The predictive probability is the posterior mean, 3/(3+2).', 'alpha, beta = 3, 2\nprint(alpha / (alpha + beta))'],
      ['10.2', 'code-output', 'Where does a single 1D cluster center move given these members?', ['4.0', '5.0', '6.0', '3.0'], 0, 'The centroid is the arithmetic mean of assigned points: (0+3+9)/3.', 'members = [0, 3, 9]\nprint(sum(members) / len(members))'],
      ['10.2', 'mcq', 'Why compare runs with different starting centers?', ['It always changes the input data', 'It changes the target number of clusters automatically', 'Lloyd updates can converge to different local solutions', 'K-means has no objective'], 2, 'Different initial assignments can fall into distinct local optima.'],
      ['10.3', 'concept', 'What distinguishes an EM expectation step from a k-means assignment step?', ['EM assigns fractional responsibilities', 'EM never assigns observations', 'K-means always uses fractional weights', 'Both require supplied labels'], 0, 'EM uses conditional component probabilities where k-means uses one nearest center.'],
    ]),
  chapter(11, 'causality', 'Causality', 329, 338,
    'Distinguish observing an event from enforcing it, then use structural models to ask what would have happened in a different version of the same case. The sprinkler and confounding examples show why a statistical association does not directly give an interventional effect.',
    [
      s('11.1', 'Do Questions', 329, 'An intervention replaces the mechanism for a variable instead of simply restricting the model to an observed value.', 'Remove the direct effects of the intervened variable’s original parents on that variable.', 'Leave downstream mechanisms intact and recompute the consequences. The demo totals probability mass with [sum()](https://docs.python.org/3/library/functions.html#sum) over [generator expressions](https://docs.python.org/3/reference/expressions.html#generator-expressions).'),
      s('11.2', 'Counterfactual Reasoning', 332, 'Use observed evidence to infer the factual context, change an action or condition in a paired world, and predict its outcome.', 'The paired worlds share exogenous factors for the same case.', 'Different deterministic mechanisms can agree observationally yet disagree counterfactually.'),
    ],
    [file('intervention.py', 'Observe or intervene?', 'Enumerate a small structural model in which a shared cause produces an observational association.', `
def model(rain, do_sprinkler=None):
    sprinkler = not rain if do_sprinkler is None else do_sprinkler
    wet = rain or sprinkler
    return sprinkler, wet

contexts = [(True, 0.25), (False, 0.75)]
mass_when_off = sum(p for rain, p in contexts if not model(rain)[0])
observed = sum(p for rain, p in contexts
               if not model(rain)[0] and model(rain)[1]) / mass_when_off
intervened = sum(p for rain, p in contexts if model(rain, False)[1])
print(f"P(wet | off) = {observed:.2f}")
print(f"P(wet | do(off)) = {intervened:.2f}")
assert (observed, intervened) == (1.0, 0.25)
`)],
    [
      ['11.1', 'concept', 'How does do(Sprinkler=off) differ from observing the sprinkler off?', ['It changes only the query name', 'It replaces the mechanism determining sprinkler state', 'It removes all children of the sprinkler', 'It conditions every variable on zero'], 1, 'An intervention sets the variable without selecting only cases in which its normal mechanism sets it off.'],
      ['11.1', 'mcq', 'If weather affects both sprinkler use and wet grass, what could explain an association without a sprinkler effect?', ['A class label', 'A deleted destination state', 'Weather as a common cause', 'A requirement that grass cannot be wet'], 2, 'Common causes can induce statistical association even absent a direct causal effect.'],
      ['11.1', 'code-output', 'The normal sprinkler is off when it rains. What does forcing it off change here?', ['True False', 'True True', 'False False', 'False True'], 3, 'Without rain, the normal sprinkler makes the grass wet. Forcing it off leaves the grass dry.', 'rain = False\nnormal = not rain\nprint(rain or False, rain or normal)'],
      ['11.2', 'concept', 'What ties the factual and counterfactual worlds to the same case?', ['Shared exogenous variables', 'Independent redraws of all context', 'Identical values for the intervened variable', 'Identical outcomes by definition'], 0, 'The paired models share background causes while allowing different interventions and outcomes.'],
      ['11.2', 'mcq', 'Why can two observationally indistinguishable models give different counterfactual answers?', ['All probabilities in one must be invalid', 'The two models can specify different unit-level mechanisms', 'Counterfactuals ignore structural assignments', 'Conditioning and intervening are always identical'], 1, 'Observational distributions need not determine how an individual outcome would change under a different intervention.'],
    ]),
  chapter(12, 'preferences', 'Preferences', 339, 342,
    'Compare candidate houses on multiple features with an additive value model. The book’s graphical controls let you alter preference weights and observe rank changes; the runnable example performs the same calculation without a desktop GUI.',
    [
      s('12.1', 'Preference weighting GUI', 339, 'A weighted sum combines feature scores into a preference value and supports interactive what-if comparisons.', 'Weights express tradeoffs on the selected feature scales. The demo uses [zip()](https://docs.python.org/3/library/functions.html#zip) to pair weights with feature scores.', 'Recompute rankings after changing weights; a favorite under one preference profile may lose under another.', 'A weighted sum is an additive model and does not represent feature interactions.'),
    ],
    [file('weighted_preferences.py', 'House-rank sensitivity', 'Compare the same two houses under convenience-first and space-first profiles.', `
houses = {"Downtown": (9, 3), "Suburban": (5, 8)}

def utilities(weights):
    return {name: sum(w * value for w, value in zip(weights, values))
            for name, values in houses.items()}

convenience_first = utilities((0.8, 0.2))
space_first = utilities((0.2, 0.8))
for label, scores in [("Convenience", convenience_first), ("Space", space_first)]:
    print(f"{label}: {max(scores, key=scores.get)}")
assert max(convenience_first, key=convenience_first.get) == "Downtown"
assert max(space_first, key=space_first.get) == "Suburban"
`)],
    [
      ['12.1', 'concept', 'What does an additive preference model combine?', ['Only feature names', 'Weighted feature scores', 'Only the most expensive feature', 'The number of candidate houses'], 1, 'Each score contributes to the final utility multiplied by its corresponding weight.'],
      ['12.1', 'code-output', 'What utility does the house receive?', ['5.0', '8.0', '3.5', '5.5'], 2, 'The weighted sum is 0.25×8 + 0.75×2 = 3.5.', 'scores, weights = [8, 2], [0.25, 0.75]\nprint(sum(w*s for w, s in zip(weights, scores)))'],
      ['12.1', 'mcq', 'Which change makes a positive feature irrelevant to a weighted sum?', ['Give it the largest weight', 'Double its weight', 'Increase its raw score', 'Set its weight to zero'], 3, 'A zero coefficient contributes zero regardless of the feature value.'],
      ['12.1', 'code-output', 'Which house wins under this profile?', ['suburban', 'downtown', 'Both tie', 'Neither can be scored'], 0, 'The utilities are 4.2 for downtown and 7.4 for suburban, so suburban wins.', 'homes = {"downtown": (9, 3), "suburban": (5, 8)}\nprint(max(homes, key=lambda h: 0.2*homes[h][0] + 0.8*homes[h][1]))'],
      ['12.1', 'concept', 'What should a user infer when changing one slider reverses a ranking?', ['One house has objectively improved', 'The ranking is sensitive to that tradeoff', 'Weighted sums are impossible', 'Feature measurements necessarily changed'], 1, 'The same feature measurements now contribute differently; the reversal exposes sensitivity to preferences.'],
    ]),
]
