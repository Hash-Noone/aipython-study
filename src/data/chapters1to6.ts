import { chapter, file, section as s } from './defineChapter'

export const chapters1to6 = [
  chapter(1, 'python-for-ai', 'Python for Artificial Intelligence', 9, 24,
    'AIPython uses readable Python to make algorithms inspectable. Start by running a script, then use collections and lazy generators to express search and data operations. Finally, explore the tracing, selection, probability and testing utilities reused throughout the book.',
    [
      s('1.1', 'Why Python?', 9, 'Python makes the control flow and data structures of an AI algorithm easy to inspect.', 'Prefer clear reference implementations to micro-optimizations.', 'Measure a bottleneck before replacing it.'),
      s('1.2', 'Getting Python', 10, '[Install Python 3](https://www.python.org/downloads/) and verify which interpreter the shell resolves.', 'Run [python3 --version](https://docs.python.org/3/using/cmdline.html#cmdoption-V) to confirm the interpreter.', 'Keep third-party tools separate from the standard-library examples.'),
      s('1.3', 'Running Python', 10, 'Use the [REPL](https://docs.python.org/3/tutorial/interpreter.html#interactive-mode) for experiments or [run a source file as a script](https://docs.python.org/3/tutorial/interpreter.html#invoking-the-interpreter).', 'The REPL prints expression results; a script normally needs [print()](https://docs.python.org/3/library/functions.html#print).', 'Import reusable definitions without launching a demonstration guarded by [__name__ == "__main__"](https://docs.python.org/3/library/__main__.html#idiomatic-usage).'),
      s('1.4', 'Pitfalls', 11, 'Pay attention to Python syntax and runtime behavior when translating pseudocode.', '[Indentation](https://docs.python.org/3/reference/lexical_analysis.html#indentation) defines blocks.', 'Assignment can [alias a mutable object](https://docs.python.org/3/tutorial/classes.html#a-word-about-names-and-objects) instead of copying it.'),
      s('1.5', 'Features of Python', 11, 'Collections, [comprehensions](https://docs.python.org/3/tutorial/datastructures.html#list-comprehensions), [generators](https://docs.python.org/3/tutorial/classes.html#generators) and first-class functions give compact representations of data and algorithms.', 'Use [sets](https://docs.python.org/3/tutorial/datastructures.html#sets) for membership and [dictionaries](https://docs.python.org/3/tutorial/datastructures.html#dictionaries) for key-to-value lookup.', 'A generator yields lazily; pass [functions as arguments](https://docs.python.org/3/tutorial/controlflow.html#lambda-expressions) to customize algorithms.', 'Use [f-strings](https://docs.python.org/3/tutorial/inputoutput.html#formatted-string-literals) to format trace messages.'),
      s('1.6', 'Useful Libraries', 16, 'Time small snippets and plot measurements to compare behavior.', 'The [timeit module](https://docs.python.org/3/library/timeit.html) repeats code to measure elapsed time.', '[Matplotlib](https://matplotlib.org/stable/users/explain/quick_start.html) draws figures in the book; browser demos can print the underlying data.'),
      s('1.7', 'Utilities', 18, 'Shared utilities display traces, choose high-scoring alternatives and perform randomized selection.', 'A display level filters diagnostic messages.', 'Argmax returns an optimizing alternative, not its score; [max() with a key function](https://docs.python.org/3/library/functions.html#max) can select one such alternative.', 'Sample according to the requested probability mass, for example with [random.choices()](https://docs.python.org/3/library/random.html#random.choices).'),
      s('1.8', 'Testing Code', 21, '[Assertions](https://docs.python.org/3/reference/simple_stmts.html#the-assert-statement) and the AIPython test suite check examples against known behavior.', 'A failing assertion marks an unmet expectation.', 'Test algorithms on small inputs with predictable answers.'),
    ],
    [file('python_utilities.py', 'Lazy candidates and argmax', 'Yield candidates on demand and compare tied scores without sorting.', `
def myrange(stop):
    number = 0
    while number < stop:
        yield number
        number += 1

def argmaxall(items, score):
    best_score = None
    best_items = []
    for item in items:
        value = score(item)
        if not best_items or value > best_score:
            best_score, best_items = value, [item]
        elif value == best_score:
            best_items.append(item)
    return best_items

scores = [2, 4, 4, 1]
winners = argmaxall(myrange(len(scores)), scores.__getitem__)
print(f"Best positions: {winners}")
assert winners == [1, 2]
`)],
    [
      ['1.3', 'concept', 'Which lets you experiment with expressions without creating a script?', ['The REPL', 'An assertion', 'A package installer', 'A list comprehension'], 0, 'The REPL reads and evaluates individual entries interactively.'],
      ['1.4', 'code-output', 'What does this print?', ['[1]', '[2]', '[1, 2]', '[]'], 2, 'The two names refer to the same list, so appending through b changes the object seen through a.', 'a = [1]\nb = a\nb.append(2)\nprint(a)'],
      ['1.5', 'code-output', 'What does this print?', ['0', '1', '[0, 1, 4]', '4'], 1, 'The initial next consumes the square of 0; the second consumes the square of 1.', 'g = (x*x for x in range(3))\nnext(g)\nprint(next(g))'],
      ['1.7', 'mcq', 'What should argmax return when evaluating candidate actions?', ['The first score computed', 'The sum of scores', 'The largest score itself', 'An action with the largest score'], 3, 'The argmax is an input that attains the maximum, rather than the maximum value.'],
      ['1.8', 'concept', 'Which test best checks an argmax-all function’s behavior on ties?', ['Time one random input', 'Assert a known tie returns both best inputs', 'Assert the result is a list', 'Print all inputs without checking the result'], 1, 'The assertion directly checks that ties do not discard a maximizing candidate.'],
    ]),
  chapter(2, 'agent-architectures', 'Agent Architectures and Hierarchical Control', 25, 40,
    'Model an environment independently of the policy that acts in it. The paper-buying example traces stock and prices over time; the robot example separates target selection, steering and physical motion so each layer solves a smaller problem.',
    [
      s('2.1', 'Representing Agents and Environments', 25, 'A simulation alternates between an agent choosing actions and an environment returning percepts.', 'A percept may reveal only part of the environment state.', 'The simulator connects the two interfaces without implementing either policy or dynamics. The paper-buying demo uses separate [Python classes](https://docs.python.org/3/tutorial/classes.html) for the agent and the environment.'),
      s('2.2', 'Paper buying agent and environment', 27, 'The buyer reacts to price and inventory under changing demand, and plots the observed trajectory.', 'Distinguish environment state updates from buying rules.', 'Use the trace to see whether buying decisions keep stock available.'),
      s('2.3', 'Hierarchical Controller', 31, 'The book splits robot control into top, middle and body layers and tests trajectories in worlds with walls.', 'Top selects destinations, middle handles local steering, and body applies motion.', 'Obstacle avoidance alone need not escape a trap.'),
    ],
    [file('agent_buying.py', 'Paper-buying simulation', 'Trace a paper buyer that observes current price and stock, then decides how much to order.', `
class PaperEnvironment:
    def __init__(self, prices, demand):
        self.prices = prices
        self.demand = demand
        self.day = 0
        self.stock = 3

    def percept(self):
        return self.prices[self.day], self.stock

    def step(self, order):
        self.stock = max(0, self.stock + order - self.demand[self.day])
        self.day += 1

class PaperAgent:
    def choose(self, percept):
        price, stock = percept
        if stock < 2 or (price < 4 and stock < 5):
            return 6 - stock
        return 0

environment = PaperEnvironment([5, 3, 7, 6], [2, 1, 4, 2])
agent = PaperAgent()
while environment.day < len(environment.prices):
    price, stock = environment.percept()
    order = agent.choose((price, stock))
    print(f"day={environment.day} price={price} stock={stock} order={order}")
    environment.step(order)
assert environment.stock == 4
`)],
    [
      ['2.1', 'concept', 'Which is a percept in the paper-buying example?', ['A decision to order six units', 'The currently advertised paper price', 'All future demand', 'The source code for the policy'], 1, 'The current price is an observation returned by the environment, rather than an action or hidden future state.'],
      ['2.1', 'mcq', 'After selecting an action, what does the simulation loop do?', ['Replace the policy', 'Restart the agent', 'Declare success', 'Pass the action to the environment and obtain a new percept'], 3, 'The environment applies its transition rules and exposes the next observation.'],
      ['2.2', 'code-output', 'What is printed after this day’s purchase and consumption?', ['0', '4', '1', '6'], 2, 'The order brings stock to five; consuming four leaves one.', 'stock, order, used = 2, 3, 4\nprint(max(0, stock + order - used))'],
      ['2.3', 'concept', 'Which layer selects the next destination in the hierarchical robot?', ['Top', 'Body', 'Middle', 'World'], 0, 'The top layer chooses goals and delegates steering to the middle layer.'],
      ['2.3', 'mcq', 'What can a trajectory reveal that an obstacle-contact counter cannot?', ['The exact source code', 'The next wall layout', 'Repeated loops without contact', 'A proof that no trap exists'], 2, 'A robot can continue avoiding contact while looping indefinitely; position history exposes the pattern.'],
    ]),
  chapter(3, 'searching-for-solutions', 'Searching for Solutions', 41, 68,
    'Define search independently of a particular graph by supplying a start, neighbors and a goal test. Compare frontier strategies on delivery and grid problems, then use heuristics, multiple-path pruning and branch-and-bound to avoid unnecessary work.',
    [
      s('3.1', 'Representing Search Problems', 41, 'An explicit graph lists arcs; an implicit problem computes successors when requested.', 'A path stores traversal history and cumulative arc cost.', 'Goal testing concerns the end node, while path cost depends on all arcs.'),
      s('3.2', 'Generic Searcher and Variants', 54, 'The generic search loop changes behavior when the frontier is a stack or a priority queue.', 'A* orders paths by g + h.', 'With a consistent heuristic, a node can be closed when expanded.', 'Trace expansion order to diagnose priority behavior. The demo uses [heapq](https://docs.python.org/3/library/heapq.html#priority-queue-implementation-notes) for the priority queue and [itertools.count()](https://docs.python.org/3/library/itertools.html#itertools.count) to break ties.'),
      s('3.3', 'Branch-and-bound Search', 65, 'A depth-first solver keeps the best complete solution and discards paths whose lower bound cannot improve it.', 'An improved solution lowers the incumbent bound.', 'The pruning estimate must not overestimate the cost of finishing.'),
    ],
    [file('astar.py', 'A* on a delivery graph', 'Use a heap frontier and best-known path costs to find a low-cost delivery route.', `
from heapq import heappop, heappush
from itertools import count

def astar(graph, start, goal, heuristic):
    order = count()
    frontier = [(heuristic[start], next(order), 0, start, [start])]
    best = {start: 0}
    while frontier:
        _, _, cost, node, path = heappop(frontier)
        if cost != best[node]:
            continue
        if node == goal:
            return path, cost
        for neighbor, step_cost in graph.get(node, ()):
            total = cost + step_cost
            if total < best.get(neighbor, float("inf")):
                best[neighbor] = total
                heappush(frontier, (total + heuristic[neighbor], next(order),
                                    total, neighbor, path + [neighbor]))
    return None

roads = {"Office": [("Lab", 2), ("Mail", 7)], "Lab": [("Mail", 3)]}
remaining = {"Office": 4, "Lab": 3, "Mail": 0}
result = astar(roads, "Office", "Mail", remaining)
print(result)
assert result == (["Office", "Lab", "Mail"], 5)
`)],
    [
      ['3.1', 'concept', 'Which part of a search problem provides the outgoing arcs for a node?', ['The goal predicate', 'The start node', 'The successor function', 'The final path'], 2, 'The successor function enumerates legal next steps and their arc costs.'],
      ['3.1', 'code-output', 'What cumulative cost is printed?', ['7', '9', '2', '5'], 1, 'Path cost is the sum 2 + 5 + 2.', 'arc_costs = [2, 5, 2]\nprint(sum(arc_costs))'],
      ['3.2', 'code-output', 'Which candidate is popped first under A*?', ['B', 'C', 'A', 'They tie'], 2, 'Their f scores are A=5, B=6 and C=7; the heap pops the minimum.', 'from heapq import heappush, heappop\nq = []\nfor n, g, h in [("A", 3, 2), ("B", 2, 4), ("C", 7, 0)]:\n    heappush(q, (g+h, n))\nprint(heappop(q)[1])'],
      ['3.2', 'mcq', 'What does a zero heuristic make A* prioritize?', ['Smallest accumulated cost g', 'Smallest number of neighbors', 'Most recent insertion', 'Largest accumulated cost g'], 0, 'The ordering key g+h reduces to g, giving uniform-cost search.'],
      ['3.3', 'concept', 'With incumbent cost 12, which lower bound proves a branch cannot produce a strictly better result?', ['0', '9', '11', '12'], 3, 'Every completion costs at least 12, so none can lower the incumbent.'],
    ]),
  chapter(4, 'reasoning-with-constraints', 'Reasoning with Constraints', 69, 108,
    'Represent problems such as crosswords and n-queens with finite variables and scoped constraints. Compare systematic assignment and domain pruning with stochastic repair, then extend the formulation to choose a minimum-penalty solution instead of just a feasible one.',
    [
      s('4.1', 'Constraint Satisfaction Problems', 69, 'A CSP is a set of finite-domain variables plus predicates over named scopes.', 'A solution assigns every variable.', 'Every hard constraint must hold on the projection of the assignment to its scope.'),
      s('4.2', 'A Simple Depth-first Solver', 83, 'Backtracking extends a partial assignment one variable at a time and evaluates fully assigned constraints.', 'Do not evaluate a scope before all its arguments are bound. The demo uses [all()](https://docs.python.org/3/library/functions.html#all) to check constraints and [argument unpacking](https://docs.python.org/3/tutorial/controlflow.html#unpacking-argument-lists) to pass values to each predicate.', 'Backtrack immediately when a scoped predicate fails.'),
      s('4.3', 'Converting CSPs to Search Problems', 85, 'A partial assignment becomes a node and a consistent extension becomes an arc.', 'Start from the empty assignment.', 'A goal covers all variables without violations.'),
      s('4.4', 'Consistency Algorithms', 87, 'Generalized arc consistency removes values lacking supporting combinations in a constraint scope.', 'Reconsider affected arcs after domains shrink.', 'An empty domain proves failure; remaining non-singleton domains may need splitting.'),
      s('4.5', 'Solving CSPs using Stochastic Local Search', 96, 'Local search changes a complete assignment to repair currently violated constraints.', 'Focus changes on conflicting variables or constraints.', 'Compare distributions across runs rather than relying on one random runtime.'),
      s('4.6', 'Discrete Optimization', 105, 'Soft constraints add costs, so the goal changes from satisfying predicates to minimizing penalties.', 'An incumbent supplies an upper bound on attainable cost.', 'A lower bound can prune a partial assignment before completion.'),
    ],
    [file('csp_coloring.py', 'Backtracking map coloring', 'Solve a triangle coloring CSP using scoped constraints and early failure.', `
def solve(domains, constraints):
    names = list(domains)

    def visit(assignment):
        if len(assignment) == len(names):
            return assignment
        name = names[len(assignment)]
        for value in domains[name]:
            step = {**assignment, name: value}
            if all(not all(x in step for x in scope)
                   or predicate(*(step[x] for x in scope))
                   for scope, predicate in constraints):
                result = visit(step)
                if result is not None:
                    return result
        return None

    return visit({})

names = ["A", "B", "C"]
def different(a, b):
    return a != b

constraints = [(edge, different) for edge in [("A", "B"), ("B", "C"), ("C", "A")]]
answer = solve({name: ["red", "blue", "green"] for name in names}, constraints)
print(answer)
assert answer is not None and len(set(answer.values())) == 3
assert solve({name: ["red", "blue"] for name in names}, constraints) is None
`)],
    [
      ['4.1', 'concept', 'What is the scope of a binary constraint X ≠ Y?', ['Every variable in the CSP', 'The variables X and Y', 'Only allowed values of X', 'The search frontier'], 1, 'A scope is the ordered collection of variables whose values are supplied to the constraint.'],
      ['4.2', 'code-output', 'What is printed when the bound variables are checked?', ['True', '[]', 'False', 'KeyError'], 2, 'Both variables are assigned the same value, so the inequality test fails.', 'partial = {"X": "red", "Y": "red"}\nprint(partial["X"] != partial["Y"])'],
      ['4.4', 'code-output', 'What remains in X’s domain after checking support from Y?', ['[2]', '[1, 2]', '[1]', '[]'], 0, 'Only 2 differs from Y’s sole value 1 and therefore has support.', 'x, y = [1, 2], [1]\nprint([a for a in x if any(a != b for b in y)])'],
      ['4.5', 'mcq', 'What is the state of a typical stochastic CSP repair algorithm?', ['A set of unassigned variables', 'Only known satisfying assignments', 'An ordered list of goals', 'A complete assignment that may violate constraints'], 3, 'A local repair move alters one or more values in a complete candidate.'],
      ['4.6', 'concept', 'What is the objective when all constraints are soft with additive costs?', ['Maximize violations', 'Minimize total penalties', 'Maximize the number of variables', 'Remove every domain value'], 1, 'A soft constraint contributes a penalty; competing assignments are compared by their total cost.'],
    ]),
  chapter(5, 'propositions-and-inference', 'Propositions and Inference', 109, 130,
    'Encode facts and definite clauses in a propositional knowledge base. Derive answers either from the facts up or from the query down, and inspect explanations, assumptions and failures when the evidence is incomplete.',
    [
      s('5.1', 'Representing Knowledge Bases', 109, 'A clause links a head atom to the conjunction of its body atoms.', 'An empty body represents an unconditional fact.', 'Askables provide answers from outside the rule set.'),
      s('5.2', 'Provers', 113, 'A common query operation allows the same knowledge base to be interrogated with different proof algorithms.', 'Compare all provers on known queries.', 'A query can ask for a conjunction of goals.'),
      s('5.3', 'Bottom-up Proofs (with askables)', 113, 'Repeatedly add heads with satisfied bodies until no new atoms can be derived.', 'Facts seed the fixed point. The demo uses [set operations](https://docs.python.org/3/library/stdtypes.html#set-types-set-frozenset) to test whether every premise is known and add new facts.', 'A finite propositional vocabulary bounds the number of additions.'),
      s('5.4', 'Top-down Proofs (with askables)', 115, 'Select a goal and replace it with the body of a rule whose head matches it.', 'Try alternative clauses on failure.', 'A recursive proof order can loop without cycle handling.'),
      s('5.5', 'Top-down with Tabling', 116, 'Remember subgoals and propagate answers instead of recomputing every repeated proof.', 'A table distinguishes known answers from subgoals still in progress.', 'Tabling can handle recursive dependencies in finite positive programs.'),
      s('5.6', 'Debugging and Explanation', 119, 'The electrical example uses proof traces to expose a rule that produced an unexpected conclusion.', 'Inspect the supporting rule before changing it.', 'A trace connects user-visible answers to concrete premises.'),
      s('5.7', 'Assumables', 123, 'Abduction searches for assumption sets that support a query and uses conflicts to reason about diagnoses.', 'An explanation should not assume more than needed.', 'A diagnosis must address each conflict.'),
      s('5.8', 'Negation-as-failure', 128, 'A negated goal can succeed if the positive proof fails under the program’s operational semantics.', 'Not provable is different from explicitly false.', 'Recursive dependencies through negation need care.'),
    ],
    [file('bottom_up.py', 'Definite-clause fixed point', 'Derive electrical conclusions by repeatedly firing rules with proven premises.', `
def fixed_point(clauses):
    known = set()
    while True:
        newly_true = {head for head, body in clauses if set(body) <= known}
        if newly_true <= known:
            return known
        known.update(newly_true)

rules = [
    ("lit", ("live", "bulb_ok")),
    ("live", ("connected", "power")),
    ("bulb_ok", ()),
    ("connected", ()),
    ("power", ()),
    ("alarm", ("fault",)),
]
facts = fixed_point(rules)
print(sorted(facts))
assert "lit" in facts and "alarm" not in facts
`)],
    [
      ['5.1', 'concept', 'What does a clause with an empty body represent?', ['A conflict', 'A failed proof', 'An unconditional fact', 'A required external answer'], 2, 'No premises need to be established for its head to be true.'],
      ['5.3', 'code-output', 'What is the result after both bottom-up passes?', ["['a', 'b', 'c']", "['a']", "['a', 'b']", "['b', 'c']"], 0, 'The first pass adds b from a and the second adds c from b.', 'known = {"a"}\nrules = [("c", {"b"}), ("b", {"a"})]\nfor _ in range(2):\n    known |= {h for h, body in rules if body <= known}\nprint(sorted(known))'],
      ['5.4', 'mcq', 'A goal g matches the head of g ← a ∧ b. Which obligation does top-down search use next for this rule?', ['Prove g twice', 'Prove a and b', 'Prove either a or b', 'Discard both premises'], 1, 'A rule discharges its head only after all body atoms succeed.'],
      ['5.5', 'concept', 'Why table subgoals in top-down inference?', ['To make every atom true', 'To avoid trying any rule', 'To hide successful answers', 'To reuse recorded answers and manage repeated dependencies'], 3, 'An evaluation can share answers with other requests for the same subgoal.'],
      ['5.8', 'mcq', 'Under negation-as-failure, when does not alarm succeed?', ['When proving alarm succeeds', 'When proving alarm finitely fails', 'Whenever the word alarm appears', 'Only if alarm is a fact'], 1, 'Negation-as-failure uses unsuccessful positive proof as its operational criterion.'],
    ]),
  chapter(6, 'deterministic-planning', 'Deterministic Planning', 131, 154,
    'Encode actions as STRIPS preconditions and effects in robot delivery and blocks world. Solve for an action sequence by following states forward, regressing goals backward, encoding a bounded horizon as constraints, or building a partially ordered plan.',
    [
      s('6.1', 'Representing Actions and Planning Problems', 131, 'STRIPS operators describe when an action applies and which values it changes.', 'State variables not affected by an action retain their values.', 'A goal can specify only the state variables that matter.'),
      s('6.2', 'Forward Planning', 136, 'Search from the initial state using all actions whose preconditions hold.', 'Applying an action yields its successor state. The demo keeps pending states in a [collections.deque](https://docs.python.org/3/library/collections.html#collections.deque) for breadth-first expansion.', 'A heuristic can estimate the effort to achieve outstanding goals.'),
      s('6.3', 'Regression Planning', 141, 'Work backward from goal conditions to the requirements immediately before a relevant action.', 'Reject an action whose effects conflict with pending goals.', 'Combine its preconditions with the goals it does not establish.'),
      s('6.4', 'Planning as a CSP', 144, 'Give state features time indices and impose constraints for action effects and persistence.', 'Initial and target states constrain different time slices.', 'An unsatisfiable horizon does not rule out a longer plan.'),
      s('6.5', 'Partial-Order Planning', 148, 'Causal links record which action provides a precondition for another action.', 'Order steps only as needed.', 'Resolve a threat by ordering the interfering action outside the causal link when possible.'),
    ],
    [file('forward_strips.py', 'Forward STRIPS delivery', 'Search state space for the shortest plan to pick up and deliver a package.', `
from collections import deque

actions = [
    ("pick up", {"at_office", "parcel_office"}, {"carrying"}, {"parcel_office"}),
    ("walk to lab", {"at_office"}, {"at_lab"}, {"at_office"}),
    ("deliver", {"at_lab", "carrying"}, {"delivered"}, {"carrying"}),
]

def plan(start, goal):
    frontier = deque([(start, [])])
    seen = {start}
    while frontier:
        state, steps = frontier.popleft()
        if goal <= state:
            return steps
        for label, requires, added, removed in actions:
            if requires <= state:
                successor = (state - removed) | added
                if successor not in seen:
                    seen.add(successor)
                    frontier.append((successor, steps + [label]))
    return None

solution = plan(frozenset({"at_office", "parcel_office"}), {"delivered"})
print(solution)
assert solution == ["pick up", "walk to lab", "deliver"]
`)],
    [
      ['6.1', 'concept', 'When is a STRIPS action applicable?', ['Any effect is true', 'No other action exists', 'The goal is already reached', 'All its preconditions hold in the current state'], 3, 'Preconditions control action applicability; effects control the resulting state.'],
      ['6.2', 'code-output', 'Which facts remain after the move?', ["['at_lab']", "['carrying']", "['at_lab', 'carrying']", "['at_lab', 'at_office']"], 2, 'Only at_office is deleted; carrying persists and at_lab is added.', 'state = {"at_office", "carrying"}\nprint(sorted((state - {"at_office"}) | {"at_lab"}))'],
      ['6.3', 'mcq', 'Deliver establishes delivered and requires carrying. If clean is also a goal and unchanged by deliver, what goals precede deliver?', ['carrying and clean', 'delivered only', 'clean only', 'carrying and delivered'], 0, 'Regression substitutes the preconditions for achieved goals and retains unaffected goals.'],
      ['6.4', 'concept', 'A CSP encoding has no solution at horizon two. What follows?', ['The original problem cannot be solved', 'There is no plan within that encoding’s horizon', 'A three-step plan definitely exists', 'Every state is unreachable'], 1, 'The result only eliminates solutions represented within the tested horizon.'],
      ['6.5', 'mcq', 'What threatens a causal link that provides at_lab for a later action?', ['A concurrent action affecting only battery level', 'A goal that is already true', 'An intervening action that deletes at_lab', 'The earlier action making at_lab true'], 2, 'A damaging action between the producer and consumer can make the required condition false.'],
    ]),
]
