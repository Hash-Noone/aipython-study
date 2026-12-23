import { chapter, file, section as s } from './defineChapter'

export const chapters13to18 = [
  chapter(13, 'planning-with-uncertainty', 'Planning with Uncertainty', 343, 376,
    'Decision networks maximize expected utility given the observations available before each choice. Markov decision processes extend this to repeated decisions: use transition models, rewards and discounting to compute a policy by value iteration.',
    [
      s('13.1', 'Decision Networks', 343, 'Chance nodes model outcomes, decision nodes model choices, and utility nodes score results.', 'A decision function maps available information to an action.', 'Sum over chance outcomes and maximize over available decisions in the permitted order.'),
      s('13.2', 'Markov Decision Processes', 358, 'Use states to summarize what is needed to predict transitions and rewards, then optimize future discounted return.', 'A Bellman backup maximizes expected reward plus discounted next-state value. The demo uses [max() with a default and a key function](https://docs.python.org/3/library/functions.html#max) in separate calls to update values and extract the policy.', 'Synchronous backups read the old value vector; asynchronous updates may use values updated earlier in the same sweep.'),
    ],
    [file('value_iteration.py', 'Value iteration in a tiny MDP', 'Compare certain and risky routes by applying Bellman backups and extracting a greedy policy.', `
model = {
    "start": {"safe": [(1.0, "lower", 0.0)],
              "risky": [(0.5, "upper", 0.0), (0.5, "end", 0.0)]},
    "lower": {"finish": [(1.0, "end", 2.0)]},
    "upper": {"finish": [(1.0, "end", 5.0)]},
    "end": {},
}

def action_value(outcomes, values, gamma):
    return sum(p * (reward + gamma * values[state]) for p, state, reward in outcomes)

values = dict.fromkeys(model, 0.0)
gamma = 0.9
for _ in range(5):
    values = {s: max((action_value(outcomes, values, gamma)
                      for outcomes in actions.values()), default=0.0)
              for s, actions in model.items()}
policy = {s: max(actions, key=lambda a: action_value(actions[a], values, gamma))
          for s, actions in model.items() if actions}
print(policy)
print(f"Start value: {values['start']:.2f}")
assert policy["start"] == "risky" and values["start"] == 2.25
`)],
    [
      ['13.1', 'concept', 'What does a decision function select?', ['A utility for each random outcome', 'An action for each possible available observation', 'A new transition model', 'An observation for each utility'], 1, 'A decision rule maps the information available before the decision to a choice.'],
      ['13.1', 'code-output', 'What is the expected utility of this action?', ['4.0', '3.5', '6.0', '5.0'], 3, 'Weight each utility by its outcome probability: 0.25×2 + 0.75×6 = 5.', 'outcomes = [(0.25, 2), (0.75, 6)]\nprint(sum(p*u for p, u in outcomes))'],
      ['13.2', 'mcq', 'Which property makes an environment model Markov?', ['Rewards always equal zero', 'Every transition is deterministic', 'Current state and action suffice to specify the next transition', 'No action depends on the state'], 2, 'A Markov state captures the relevant history for predicting next-state and reward distributions.'],
      ['13.2', 'code-output', 'What single-action Bellman backup is printed?', ['6.0', '8.0', '2.0', '10.0'], 0, 'The backup is immediate reward 2 plus discounted value 0.5×8.', 'reward, gamma, next_value = 2, 0.5, 8\nprint(reward + gamma * next_value)'],
      ['13.2', 'concept', 'What distinguishes an asynchronous value-iteration sweep?', ['It ignores successor values', 'It can use some values already updated in that sweep', 'It requires all states to have identical actions', 'It learns rewards from unmodeled experience'], 1, 'Asynchronous schedules update selected states in place instead of making each backup read a fixed prior snapshot.'],
    ]),
  chapter(14, 'reinforcement-learning', 'Reinforcement Learning', 377, 412,
    'An agent learns from rewards and new observations without being given the full dynamics. Compare tabular Q-learning, SARSA, experience replay, stochastic policies and learned models. Use features to share learning across states and watch behavior in the book’s environments.',
    [
      s('14.1', 'Representing Agents and Environments', 377, 'The environment responds to actions with reward and new observations; the simulator repeats this exchange.', 'Separate the policy from environment dynamics.', 'The party and monster examples exercise these interfaces in different domains.'),
      s('14.2', 'Q Learning', 386, 'Update a state-action estimate toward observed reward plus discounted best successor value.', 'Q-learning is off-policy; SARSA bootstraps from the action actually chosen.', 'Exploration policies such as ε-greedy and UCB collect information beyond the current greedy choice. The demo seeds [random.Random](https://docs.python.org/3/library/random.html#random.Random) for reproducible exploration.'),
      s('14.3', 'Q-learning with Experience Replay', 391, 'Store observed transitions and reuse samples from the experience buffer for additional updates.', 'A bounded buffer such as a [deque with maxlen](https://docs.python.org/3/library/collections.html#collections.deque) forgets old transitions as it fills.', 'Replayed transitions need not follow their original time order.'),
      s('14.4', 'Stochastic Policy Learning Agent', 394, 'Learn a distribution over actions rather than choosing greedily from tabular values.', 'Action selection samples from the policy.', 'An update can increase the probability of an action that produced better return.'),
      s('14.5', 'Model-based Reinforcement Learner', 396, 'Estimate the reward and transition model from interactions and use it for planning.', 'Model estimation and action selection are separate operations.', 'You can compute backups over learned transitions without visiting each state for every backup.'),
      s('14.6', 'Reinforcement Learning with Features', 399, 'Represent a state-action pair by a feature vector and approximate its value with a weighted sum.', 'Updates change shared weights rather than a single table entry.', 'Features can generalize across different locations with a similar obstacle pattern.'),
      s('14.7', 'GUI for RL', 405, 'A grid display shows how actions, values and policies evolve during training.', 'Single-step the simulation to inspect an update.', 'Compare the learned preference with visited states and observed rewards.'),
    ],
    [file('q_learning.py', 'Tabular Q-learning', 'Use a seeded exploration policy and one-step Q updates to learn a preferred action.', `
from random import Random

rng = Random(21)
actions = ("short", "long")
q = {(state, action): 0.0 for state in ("start", "middle") for action in actions}
alpha, gamma = 0.2, 0.9

def transition(state, action):
    if state == "middle":
        return "end", 3.0
    if action == "short":
        return "end", 1.0
    return "middle", 0.0

for _ in range(250):
    state = "start"
    while state != "end":
        action = (rng.choice(actions) if rng.random() < 0.2
                  else max(actions, key=lambda a: q[state, a]))
        successor, reward = transition(state, action)
        next_value = 0.0 if successor == "end" else max(q[successor, a] for a in actions)
        q[state, action] += alpha * (reward + gamma * next_value - q[state, action])
        state = successor

best = max(actions, key=lambda a: q["start", a])
print(f"Greedy choice at start: {best}")
assert best == "long"
`)],
    [
      ['14.1', 'concept', 'Which signal tells a reinforcement learner how well an interaction went?', ['The full hidden dynamics', 'A target action label', 'The reward returned by the environment', 'The environment source code'], 2, 'A reward evaluates what happened without labeling the correct action.'],
      ['14.2', 'code-output', 'What value results from this Q-learning update?', ['5.0', '4.0', '2.0', '6.0'], 1, 'The target is 4+0.5×4=6; halfway from 2 to 6 is 4.', 'q, alpha, gamma = 2.0, 0.5, 0.5\nreward, best_next = 4, 4\nprint(q + alpha * (reward + gamma*best_next - q))'],
      ['14.2', 'mcq', 'What does SARSA use where Q-learning uses the maximum next Q-value?', ['The reward from the previous episode', 'The number of actions', 'The smallest next Q-value', 'The Q-value of the next action actually selected'], 3, 'SARSA follows the behavior policy by using the next state-action pair that policy chose.'],
      ['14.3', 'concept', 'Why keep transitions after first learning from them?', ['To perform additional updates from sampled past experiences', 'To remove discounting', 'To turn all states terminal', 'To make exploration unnecessary'], 0, 'Replay decouples some learning updates from the arrival of new transitions.'],
      ['14.6', 'code-output', 'What approximate action value does the linear model produce?', ['0', '4', '6', '10'], 1, 'The dot product is 3×2 + 1×(−2) = 4.', 'features, weights = [3, 1], [2, -2]\nprint(sum(x*w for x, w in zip(features, weights)))'],
    ]),
  chapter(15, 'multiagent-systems', 'Multiagent Systems', 413, 426,
    'Use a game tree to reason about an opponent in an alternating zero-sum game, and use joint-action simulations to examine simultaneous learners. Alpha–beta pruning preserves the minimax decision while avoiding branches that cannot change it.',
    [
      s('15.1', 'Minimax', 413, 'Back up terminal or depth-limited evaluations by maximizing on one turn and minimizing on the opposing turn.', 'The evaluator uses one consistent player’s perspective. The demo checks for integer leaves with [isinstance()](https://docs.python.org/3/library/functions.html#isinstance).', 'Alpha and beta bound the choices that can reach the root; a cutoff can skip irrelevant siblings.'),
      s('15.2', 'Multiagent Learning', 419, 'A simulator collects a joint action and returns observations and rewards to each agent.', 'A co-learner’s changing policy can make observed behavior nonstationary.', 'The shopping and soccer examples compare learning dynamics across runs.'),
    ],
    [file('minimax.py', 'Minimax with alpha–beta cutoffs', 'Evaluate a small alternating game tree and count how many leaves are visited.', `
def alpha_beta(node, maximizing, alpha, beta, visited):
    if isinstance(node, int):
        visited.append(node)
        return node
    best = float("-inf") if maximizing else float("inf")
    for child in node:
        value = alpha_beta(child, not maximizing, alpha, beta, visited)
        if maximizing:
            best = max(best, value)
            alpha = max(alpha, best)
        else:
            best = min(best, value)
            beta = min(beta, best)
        if alpha >= beta:
            break
    return best

tree = [[3, 5], [2, 9], [4, 7]]
visited = []
value = alpha_beta(tree, True, float("-inf"), float("inf"), visited)
print(f"Best value: {value}; evaluated leaves: {visited}")
assert value == 4 and 9 not in visited
`)],
    [
      ['15.1', 'concept', 'What does the minimizing player assume about terminal scores?', ['Lower scores are better for the minimizing player', 'Upper scores are better for both players', 'Terminal scores are discarded', 'Scores have no fixed perspective'], 0, 'With zero-sum values from the maximizer’s perspective, a smaller score is better for the opponent.'],
      ['15.1', 'code-output', 'What is the root minimax value?', ['6', '2', '4', '8'], 2, 'The minimizing child values are 2, 4 and 3. The root selects 4.', 'tree = [[2, 8], [4, 6], [3, 5]]\nprint(max(min(child) for child in tree))'],
      ['15.1', 'mcq', 'The root already guarantees 5. A minimizing child sees 3. Why can that child’s remaining moves be skipped?', ['The child is already terminal', 'Its final value can be at most 3, so it cannot improve the root’s choice', 'The child’s final value must equal 5', 'All remaining moves must be losses for both players'], 1, 'Further minimization cannot raise the child above 3, which is already worse than the available 5.'],
      ['15.2', 'concept', 'What does a simultaneous-action simulator collect before advancing the game?', ['Only the fastest agent’s action', 'One shared score but no moves', 'A full minimax tree', 'One action from each participating agent'], 3, 'The environment resolves the joint action rather than letting one player observe and react to the other’s current choice first.'],
      ['15.2', 'mcq', 'Why might the same action’s average reward change during multiagent learning?', ['Other agents can change their policies', 'Rewards always equal move counts', 'The environment must change its source code', 'Each agent observes the next outcome in advance'], 0, 'The distribution of joint actions changes when an opponent adapts.'],
    ]),
  chapter(16, 'individuals-and-relations', 'Individuals and Relations', 427, 436,
    'Move beyond propositional atoms by giving predicates arguments and allowing logical variables. Unification creates substitutions, and top-down proof search uses them to resolve a query against matching clauses, including rules about wiring and lists.',
    [
      s('16.1', 'Representing Datalog and Logic Programs', 427, 'A relational atom consists of a predicate and arguments; a clause relates one head atom to body atoms.', 'Constants name individuals, while variables stand for values to be bound. The demo represents each variable with a [frozen dataclass](https://docs.python.org/3/library/dataclasses.html#frozen-instances).', 'Fresh variable names prevent unrelated clause invocations from sharing bindings.'),
      s('16.2', 'Unification', 429, 'Build a consistent substitution that makes two terms agree, or report failure.', 'Repeated occurrences of a variable must receive compatible values.', 'Distinct constants do not unify.'),
      s('16.3', 'Knowledge Bases', 430, 'Store relational clauses and retrieve those whose heads may match a selected query.', 'Indexing by predicate limits the set of candidate clauses.', 'A fact is still a clause with an empty body.'),
      s('16.4', 'Top-down Proof Procedure', 432, 'Unify a selected goal with a fresh clause head, then prove the substituted body and remaining goals.', 'Backtrack to find alternate proofs and variable bindings.', 'Report substitutions for the query variables, not arbitrary internal names.'),
      s('16.5', 'Logic Program Example', 434, 'The examples show rules for electrical connections and relational programs such as append.', 'The same relation can answer different queries depending on which arguments are supplied.', 'Successful answers expose bindings that satisfy all goals.'),
    ],
    [file('datalog_unification.py', 'Match relational atoms', 'Find all facts compatible with a two-argument query; repeated variables must agree.', `
from dataclasses import dataclass

@dataclass(frozen=True)
class Var:
    name: str

def match(query, fact):
    predicate, terms = query
    name, values = fact
    if predicate != name or len(terms) != len(values):
        return None
    bindings = {}
    for term, value in zip(terms, values):
        if isinstance(term, Var):
            if term in bindings and bindings[term] != value:
                return None
            bindings[term] = value
        elif term != value:
            return None
    return bindings

sam, pat = "sam", "pat"
facts = [("knows", (sam, sam)), ("knows", (sam, pat)), ("knows", (pat, pat))]
x = Var("X")
answers = [result[x] for fact in facts
           if (result := match(("knows", (x, x)), fact)) is not None]
print(answers)
assert answers == ["sam", "pat"]
`)],
    [
      ['16.1', 'concept', 'In connected(Room, lab), what is Room if it can be bound to an individual during a proof?', ['A predicate', 'A logical variable', 'A probability table', 'A clause body'], 1, 'A variable represents an individual that may be determined by unification.'],
      ['16.2', 'mcq', 'Can same(X, X) unify with same(red, blue)?', ['Yes, X binds independently at each occurrence', 'Yes, by changing red to blue', 'Yes, only on the second argument', 'No, X cannot take both distinct constants'], 3, 'Both occurrences refer to one logical variable, so a single binding must satisfy both.'],
      ['16.2', 'code-output', 'Which bindings satisfy the repeated-variable query edge(X, X)?', ["['a', 'b', 'c']", "['b']", "['a', 'c']", '[]'], 2, 'The self-edges a→a and c→c satisfy equality of the two arguments.', 'facts = [("a", "a"), ("a", "b"), ("c", "c")]\nprint([left for left, right in facts if left == right])'],
      ['16.4', 'concept', 'Why rename clause variables before using the clause again?', ['To prevent separate uses from sharing variable bindings accidentally', 'To remove the clause from the program', 'To make the query’s predicate anonymous', 'To swap argument order'], 0, 'Fresh variables make each clause application independent of other applications.'],
      ['16.5', 'mcq', 'What can a relational append query sometimes do that a one-way append function does not?', ['Duplicate every result automatically', 'Find possible inputs that concatenate to a supplied result', 'Return without binding anything for every query', 'Ignore argument order entirely'], 1, 'A relation can be queried in different directions by supplying different arguments.'],
    ]),
  chapter(17, 'knowledge-graphs', 'Knowledge Graphs and Ontologies', 437, 442,
    'Use subject–predicate–object triples to store facts about individuals and relationships. Indexed lookup retrieves triples under partially bound queries. A relational prover can expose that lookup as a built-in and combine graph facts with derived rules.',
    [
      s('17.1', 'Triple Store', 437, 'The triple store indexes graph edges so a query can bind any combination of subject, predicate and object.', 'The predicate labels the relation from subject to object.', 'Use bound positions to narrow candidates, then check that every requested position agrees. The demo uses a [collections.defaultdict](https://docs.python.org/3/library/collections.html#collections.defaultdict) to build each index.'),
      s('17.2', 'Integrating Datalog and Triple Store', 440, 'A Datalog built-in queries the triple store and uses matching values to extend the current substitution.', 'Rules can combine several matching triples through shared variables.', 'Store base graph facts separately from derived rule conclusions.'),
    ],
    [file('triple_store.py', 'Indexed graph queries', 'Index triples by each position and join player-to-team matches with team-to-city matches.', `
from collections import defaultdict

class TripleStore:
    def __init__(self, triples):
        self.triples = set(triples)
        self.index = [defaultdict(set) for _ in range(3)]
        for triple in self.triples:
            for position, value in enumerate(triple):
                self.index[position][value].add(triple)

    def lookup(self, subject=None, predicate=None, object_=None):
        pattern = (subject, predicate, object_)
        buckets = [self.index[i].get(value, set())
                   for i, value in enumerate(pattern) if value is not None]
        candidates = min(buckets, key=len) if buckets else self.triples
        return sorted(row for row in candidates if all(
            expected is None or actual == expected for expected, actual in zip(pattern, row)))

store = TripleStore([("Amal", "plays_for", "Comets"),
                     ("Hana", "plays_for", "Stars"),
                     ("Comets", "based_in", "Lagos"),
                     ("Stars", "based_in", "Oslo")])
players = [player for player, _, team in store.lookup(predicate="plays_for")
           if store.lookup(team, "based_in", "Lagos")]
print(players)
assert players == ["Amal"]
`)],
    [
      ['17.1', 'concept', 'What is the predicate in (Comets, based_in, Lagos)?', ['Comets', 'Lagos', 'based_in', 'The complete triple'], 2, 'The predicate names the relationship between the subject and object.'],
      ['17.1', 'code-output', 'Which subjects have a matching predicate and object?', ["['Ada']", "['Accra']", "['Ada', 'Ben']", "['Ben']"], 0, 'Only Ada matches both likes and tea; Ben likes coffee.', 'facts = [("Ada", "likes", "tea"), ("Ben", "likes", "coffee"), ("Ada", "lives_in", "Accra")]\nprint([s for s, p, o in facts if p == "likes" and o == "tea"])'],
      ['17.1', 'mcq', 'Why index fixed positions in a triple store?', ['To stop predicates from repeating', 'To avoid scanning all facts for selective queries', 'To require every query to be fully bound', 'To make graph edges symmetric'], 1, 'A bound position can retrieve a smaller candidate bucket before filtering other positions.'],
      ['17.2', 'concept', 'Two rule goals share a team variable. What must a successful proof do?', ['Choose unrelated values for the two goals', 'Drop the team variable from the first goal', 'Require the team to be the predicate', 'Use a compatible team binding in both goals'], 3, 'A shared logical variable enforces a join on matching team bindings.'],
      ['17.2', 'code-output', 'How many distinct teams are linked to Ada by these facts?', ['1', '3', '2', '0'], 2, 'The set removes the repeated A, leaving teams A and B.', 'edges = [("Ada", "A"), ("Ada", "B"), ("Ada", "A")]\nprint(len({team for player, team in edges if player == "Ada"}))'],
    ]),
  chapter(18, 'relational-learning', 'Relational Learning', 443, 458,
    'Learn from observations that relate two entities, such as a user’s rating of an item. Collaborative filtering shares information through learned user and item representations. Relational probabilistic models instead use parameterized templates to create a concrete network for named entities.',
    [
      s('18.1', 'Collaborative Filtering', 443, 'Fit user and item representations to predict ratings for previously unseen pairs.', 'Training uses observed ratings rather than treating missing entries as zero. The demo stores user and item factors in [dictionaries](https://docs.python.org/3/tutorial/datastructures.html#dictionaries).', 'Latent vectors model interactions beyond user and item biases.', 'Plots and popular subsets can help inspect learned rating properties.'),
      s('18.2', 'Relational Probabilistic Models', 453, 'A parameterized variable specifies a family of random variables indexed by individuals.', 'Ground templates by substituting actual entities.', 'Different ground variables can share local probability parameters without sharing values.'),
    ],
    [file('collaborative_filtering.py', 'A one-factor rating model', 'Fit simple user and item latent factors from observed ratings with SGD.', `
ratings = [("Ada", "search", 4.0), ("Ada", "logic", 2.0),
           ("Bo", "search", 5.0), ("Bo", "logic", 1.0)]
users = {"Ada": 0.08, "Bo": 0.12}
items = {"search": 0.10, "logic": -0.10}
baseline = sum(r for _, _, r in ratings) / len(ratings)

def predict(user, item):
    return baseline + users[user] * items[item]

def squared_error():
    return sum((r - predict(u, i)) ** 2 for u, i, r in ratings)

before = squared_error()
for _ in range(200):
    for u, i, target in ratings:
        error = target - predict(u, i)
        old_u, old_i = users[u], items[i]
        users[u] += 0.03 * (error * old_i - 0.01 * old_u)
        items[i] += 0.03 * (error * old_u - 0.01 * old_i)
after = squared_error()
print(f"Training squared error: {before:.3f} -> {after:.3f}")
print(f"Ada/search prediction: {predict('Ada', 'search'):.2f}")
assert after < before
`)],
    [
      ['18.1', 'concept', 'Why should an unrecorded rating usually not be treated as zero?', ['Every user rates all items', 'Zero is larger than a missing rating', 'A missing rating is evidence of a bad item', 'Missing means unobserved, not a measured preference'], 3, 'Using zeros for missing entries creates artificial negative examples.'],
      ['18.1', 'code-output', 'What score is produced by the latent vectors and baseline?', ['1', '3', '4', '5'], 2, 'The dot product is 2×1 + 1×(−1) = 1; adding the baseline gives 4.', 'u, i, baseline = [2, 1], [1, -1], 3\nprint(baseline + sum(x*y for x, y in zip(u, i)))'],
      ['18.1', 'mcq', 'What does a learned shared latent space let a recommender represent?', ['Interactions between user traits and item traits', 'Only the global rating average', 'All missing ratings as measured facts', 'A separate exact parameter for every unseen pair'], 0, 'A user-item dot product captures how the item’s representation interacts with that user’s representation.'],
      ['18.2', 'concept', 'What does grounding Grade(Student, Course) do?', ['Delete the student and course arguments', 'Instantiate a random variable for specific students and courses', 'Force each grade to the same observed value', 'Replace probabilities with deterministic rankings'], 1, 'Substituting named individuals turns a relational template into concrete nodes.'],
      ['18.2', 'code-output', 'How many ground grade variables does the template produce?', ['3', '5', '9', '6'], 3, 'There is one variable per student-course pair, giving 2×3=6.', 'from itertools import product\nstudents = ["Ada", "Bo"]\ncourses = ["search", "logic", "learning"]\nprint(len(list(product(students, courses))))'],
    ]),
]
