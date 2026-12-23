import { chapter, section } from './defineChapter'
import type { CodeFile } from './types'

const s = (number: string, title: string, summary: string, ...points: string[]) => section(number, title, 0, summary, ...points)
const track = (...input: Parameters<typeof chapter>) => ({ ...chapter(...input), track: 'applied' as const })

function exercise(filename: string, title: string, description: string, prompt: string, hint: string,
  example: string, target: string, blank: string, checkCode: string): CodeFile {
  const solution = example.trim() + '\n'
  const starterCode = solution.replace(target, blank)
  return {
    filename, title, description, code: starterCode,
    exercise: { prompt, hint, starterCode, solution, checkCode: checkCode.trim() },
  }
}

export const appliedTracks = [
  track(19, 'numpy', 'NumPy & Vectorized Arrays', 0, 0,
    'Think in array shapes, axes and whole-array operations. The runnable lab mirrors NumPy semantics using lists so it needs no installed package; its API notes show how to translate to NumPy.',
    [
      s('19.1', 'Create arrays and read shapes', '[NumPy arrays](https://numpy.org/doc/stable/reference/generated/numpy.ndarray.html) contain elements of a common dtype and expose a shape tuple.', 'Use [np.array](https://numpy.org/doc/stable/reference/generated/numpy.array.html), [np.zeros](https://numpy.org/doc/stable/reference/generated/numpy.zeros.html) or [np.arange](https://numpy.org/doc/stable/reference/generated/numpy.arange.html).', 'A 2×3 matrix has shape (2, 3).'),
      s('19.2', 'Broadcast across axes', '[Broadcasting](https://numpy.org/doc/stable/user/basics.broadcasting.html) aligns dimensions from the right and expand dimensions of size one.', 'A length-three vector broadcasts across rows of a 2×3 matrix.', 'Mismatched sizes fail if neither dimension is one.'),
      s('19.3', 'Dot products and matrix operations', 'An inner product sums products along a shared axis; matrix multiplication combines each row with each column.', 'Use [@ for matrix products](https://numpy.org/doc/stable/reference/generated/numpy.matmul.html); * is elementwise for ndarrays.', 'The inner dimensions of matrix operands must agree.'),
      s('19.4', 'Index, slice and mask', 'Use [slicing and Boolean indexing](https://numpy.org/doc/stable/user/basics.indexing.html) to select rectangular subsets or matching elements and rows.', 'A mask must match the axes it selects.', 'Basic slices often share memory with the original ndarray.'),
    ],
    [exercise('vectorized_arrays.py', 'Center columns', 'Broadcast a vector of column means over a matrix.',
      'Replace the TODO in center_columns so every column of the centered matrix has mean zero.',
      'Use zip(*matrix) to read columns, then zip each row with the list of means.',
      `
matrix = [[2, 4, 6], [4, 6, 8]]

def center_columns(matrix):
    means = [sum(column) / len(column) for column in zip(*matrix)]
    return [[value - mean for value, mean in zip(row, means)] for row in matrix]

centered = center_columns(matrix)
print(centered)
print("Column sums:", [sum(column) for column in zip(*centered)])
`,
      '    means = [sum(column) / len(column) for column in zip(*matrix)]\n    return [[value - mean for value, mean in zip(row, means)] for row in matrix]',
      '    # TODO: subtract the per-column means\n    return matrix',
      `
values = [[2.5, -7.0, 6.0], [7.0, 2.0, -3.0], [0.0, -4.0, 1.0], [-4.5, 1.0, 4.0]]
original = [row[:] for row in values]
actual = center_columns(values)
assert len(actual) == len(original) and all(len(row) == len(original[0]) for row in actual), "Keep the original matrix shape."
for before, after in zip(zip(*original), zip(*actual)):
    mean = sum(before) / len(before)
    assert abs(sum(after)) < 1e-9, "The centered values in each column must sum to zero."
    assert all(abs(out - (value - mean)) < 1e-9 for value, out in zip(before, after)), "Subtract the same column mean from every value in that column."
`)],
    [
      ['19.1', 'concept', 'What shape describes two rows and three columns?', ['(3, 2)', '(2, 3)', '(6,)', '(2, 2)'], 1, 'By convention the first dimension represents rows and the second columns.'],
      ['19.2', 'mcq', 'Which vector broadcasts across the columns of a (2, 3) array?', ['Shape (2,)', 'Shape (4,)', 'Shape (3,)', 'Shape (6,)'], 2, 'The trailing dimension is 3, which matches a length-three vector.'],
      ['19.3', 'code-output', 'What is the dot product?', ['11', '5', '6', '10'], 0, 'Multiply matching components then sum: 1×3 + 2×4 = 11.', 'x, y = [1, 2], [3, 4]\nprint(sum(a*b for a, b in zip(x, y)))'],
      ['19.3', 'mcq', 'What is the shape of (2, 3) @ (3, 4)?', ['(3, 3)', '(2, 3)', '(3, 4)', '(2, 4)'], 3, 'The shared dimension of three is contracted; the outer dimensions remain.'],
      ['19.4', 'code-output', 'Which values pass the mask?', ['[1, 3]', '[4, 8]', '[8]', '[1, 4, 8, 3]'], 1, 'Only 4 and 8 meet the greater-than-or-equal condition.', 'print([x for x in [1, 4, 8, 3] if x >= 4])'],
    ]),
  track(20, 'pandas', 'Pandas & Tabular Data', 0, 0,
    'Explore filtering, grouping and joining labeled tables, then reshape grouped data as a pivot summary. The browser lab uses dictionaries to show the operations without requiring pandas.',
    [
      s('20.1', 'Read and inspect DataFrames', 'A [DataFrame](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.html) aligns named columns against a row index.', 'Start with [shape](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.shape.html), [dtypes](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.dtypes.html) and [head()](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.head.html).', 'Select columns by label instead of assuming fixed positions.'),
      s('20.2', 'Filter rows and aggregate groups', 'Build Boolean masks and summarize selected rows by values of one or more grouping keys.', 'Use [.loc with a mask](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.loc.html) to select rows by condition.', 'A [groupby aggregation](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.groupby.html) may reduce many rows to one result per group.'),
      s('20.3', 'Join and merge tables', 'Use [pandas.merge()](https://pandas.pydata.org/docs/reference/api/pandas.merge.html) to match rows on common IDs and choose how unmatched keys are handled.', 'An inner merge keeps matches; a left merge retains every left row.', 'Check key uniqueness to avoid unintended many-to-many expansion.'),
      s('20.4', 'Build pivot summaries', 'A [pivot table](https://pandas.pydata.org/docs/reference/api/pandas.pivot_table.html) puts one categorical variable on each axis and aggregates a measure in its cells.', 'Specify aggfunc when multiple rows share a pair of keys.', 'Decide whether an empty group should be missing or zero.'),
    ],
    [exercise('tabular_summary.py', 'Revenue by region and category', 'Use an order/customer join, then aggregate order amounts into two-key pivot cells.',
      'Update pivot so that it skips refunded orders and negative amounts. Neither should contribute to the sales summary.',
      'Check the refunded Boolean and the sign of the amount before looking up the customer and adding to totals.',
      `
from collections import Counter

customers = {"a": "West", "b": "East"}
orders = [("a", "Books", 12, False), ("b", "Tools", 6, False),
          ("a", "Books", 8, True), ("a", "Tools", 4, False),
          ("b", "Tools", -2, False)]

def pivot(orders, customers):
    totals = Counter()
    for customer, category, amount, refunded in orders:
        if not refunded and amount >= 0 and customer in customers:
            totals[customers[customer], category] += amount
    return dict(totals)

for (region, category), total in sorted(pivot(orders, customers).items()):
    print(region, category, total)
`,
      '        if not refunded and amount >= 0 and customer in customers:',
      '        # TODO: keep only rows that count as revenue\n        if customer in customers:',
      `
people = {"x": "North", "y": "South", "z": "North"}
sales = [("x", "Books", 8, False), ("z", "Books", 5, False),
         ("z", "Books", 20, True), ("x", "Books", -4, False),
         ("x", "Tools", 3, False), ("y", "Books", 10, False),
         ("missing", "Books", 100, False), ("y", "Music", -1, False)]
assert pivot(sales, people) == {("North", "Books"): 13, ("North", "Tools"): 3, ("South", "Books"): 10}, "Group by region and category, excluding refunds, negative amounts, and unmatched customers."
assert pivot([], people) == {}, "No orders should produce no pivot cells."
`)],
    [
      ['20.1', 'concept', 'What is the purpose of inspecting dtypes after reading a CSV?', ['Sort every row', 'Detect columns parsed with unexpected types', 'Automatically remove duplicate rows', 'Replace all missing values'], 1, 'Numbers and dates may be loaded as strings and need conversion.'],
      ['20.2', 'code-output', 'How much revenue remains after excluding refunds?', ['20', '12', '6', '18'], 3, 'Only the 12 and 6 sales pass the condition.', 'rows = [(12, False), (6, False), (8, True)]\nprint(sum(amount for amount, refund in rows if not refund))'],
      ['20.2', 'mcq', 'Which step splits rows by region before calculating one total per region?', ['groupby', 'sort_index', 'reset_index', 'head'], 0, 'Grouping creates per-region groups, which sum then aggregates.'],
      ['20.3', 'concept', 'Which merge keeps every order even if its customer is missing?', ['An inner merge', 'A right merge with customers on the right', 'A left merge with orders on the left', 'A merge that drops nulls first'], 2, 'A left merge preserves the left table, leaving missing fields for unmatched customers.'],
      ['20.4', 'mcq', 'What does one region×category pivot cell with sum report?', ['The full source table', 'The sum for records matching both labels', 'The number of region labels', 'The largest category name'], 1, 'The two axes define the group and sum aggregates its numeric measure.'],
    ]),
  track(21, 'data-cleaning', 'Data Cleaning & Preprocessing', 0, 0,
    'Turn inconsistent raw records into data suitable for analysis. Normalize strings and dates, deduplicate on the right key, handle missing values explicitly, and fit transformations without leaking test information.',
    [
      s('21.1', 'Parse and normalize fields', '[Strip whitespace](https://docs.python.org/3/library/stdtypes.html#str.strip), normalize category spelling and [parse dates with an explicit format](https://docs.python.org/3/library/datetime.html#datetime.datetime.strptime).', 'Use ISO dates where possible.', 'Keep invalid values visible rather than silently substituting a valid date.'),
      s('21.2', 'Missing values and imputation', 'Distinguish absent data from a real zero, then decide when dropping or imputing is warranted.', 'Median imputation resists extreme values. The demo computes the fill value with [statistics.median()](https://docs.python.org/3/library/statistics.html#statistics.median).', 'Fit imputers on training data only and reuse the learned value.'),
      s('21.3', 'Duplicates and outliers', 'Define a business key for duplicates and flag suspicious numeric observations.', 'Duplicate keys may need a retention rule such as most recent. In pandas, [drop_duplicates()](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.drop_duplicates.html) can keep the first or last occurrence in the current row order.', 'An outlier can be legitimate; inspect it before discarding it.'),
      s('21.4', 'Feature scaling', 'Transform numeric features so their scales are comparable.', '[Standardization](https://scikit-learn.org/stable/modules/generated/sklearn.preprocessing.StandardScaler.html) subtracts the training mean and divides by training standard deviation.', '[Min–max scaling](https://scikit-learn.org/stable/modules/generated/sklearn.preprocessing.MinMaxScaler.html) uses training extrema; constant columns need separate handling.'),
    ],
    [exercise('clean_sales.py', 'Clean a small sales feed', 'Normalize IDs and dates, deduplicate customers, and fill missing amounts.',
      'Impute missing amounts with the median of valid deduplicated amounts, while preserving a genuine zero.',
      'Use is None rather than a truthiness test when deciding which values are missing.',
      `
from datetime import datetime
from statistics import median

rows = [(" A ", "2026/01/03", "0"), ("a", "2026/01/04", "200"),
        ("B", "2026/01/04", ""), ("C", "2026/01/05", "12")]

def clean_sales(rows):
    clean = {}
    for raw_key, raw_date, raw_amount in rows:
        key = raw_key.strip().casefold()
        date = datetime.strptime(raw_date, "%Y/%m/%d").date().isoformat()
        value = float(raw_amount) if raw_amount.strip() else None
        clean.setdefault(key, (date, value))

    valid = [value for _, value in clean.values() if value is not None]
    fill = median(valid) if valid else None
    return {key: (date, fill if value is None else value)
            for key, (date, value) in clean.items()}

for key, (date, value) in clean_sales(rows).items():
    print(key, date, value)
`,
      '    return {key: (date, fill if value is None else value)\n            for key, (date, value) in clean.items()}',
      '    # TODO: use fill for each missing amount before returning\n    return clean',
      `
result = clean_sales([(" ALPHA ", "2026/02/01", "0"),
                      ("alpha ", "2026/02/09", "999"),
                      (" BETA", "2026/02/02", " "),
                      ("GAMMA ", "2026/02/03", "2"),
                      ("DELTA", "2026/02/04", ""),
                      (" EPSILON ", "2026/02/05", "100")])
assert set(result) == {"alpha", "beta", "gamma", "delta", "epsilon"}, "Trim and normalize IDs, then deduplicate by the normalized ID."
assert result["alpha"] == ("2026-02-01", 0.0) and result["gamma"] == ("2026-02-03", 2.0) and result["epsilon"] == ("2026-02-05", 100.0), "Normalize dates to ISO format, keep the first occurrence of duplicate IDs, and preserve observed amounts, including zero."
assert result["beta"] == ("2026-02-02", 2.0) and result["delta"] == ("2026-02-04", 2.0), "Fill every missing amount with the median of valid deduplicated amounts, including zero."
assert clean_sales([]) == {}, "An empty feed should produce no records."
`)],
    [
      ['21.1', 'code-output', 'What normalized ID is printed?', ['WA-2', 'wa-2', 'wa2', ' WA-2 '], 1, 'strip removes surrounding whitespace; casefold normalizes letter case.', 'print(" WA-2 ".strip().casefold())'],
      ['21.2', 'concept', 'Why should 0 not be filled by a missing-value imputer?', ['Zero is always invalid', 'Imputers only operate on strings', 'Zero is an observed numeric value', 'Missing cannot be represented'], 2, 'A genuine zero is part of the data and is distinct from no observation.'],
      ['21.2', 'mcq', 'Where should the median for test-set imputation come from?', ['The training set', 'The test targets', 'The union of test and training inputs', 'The smallest missing value'], 0, 'A preprocessing rule fitted on training data is then applied unchanged to test data.'],
      ['21.3', 'concept', 'What should happen before removing an unexpectedly high transaction?', ['Delete every transaction for the customer', 'Set it equal to the mean', 'Remove its date', 'Check for data errors and whether it is a valid rare event'], 3, 'Unusual values can carry real information, so investigate them before altering the dataset.'],
      ['21.4', 'code-output', 'What is the standardized value?', ['2.0', '12.0', '0.5', '1.0'], 3, 'Subtract 8 and divide by 4 to obtain 1.', 'x, mean, std = 12, 8, 4\nprint((x - mean) / std)'],
    ]),
  track(22, 'rag', 'RAG & Retrieval-Augmented Generation', 0, 0,
    'Build a miniature retrieval pipeline over a local document collection. Rank chunks with TF-IDF and cosine similarity, assemble labeled context, and identify when evidence is missing. The lab runs retrieval only; it prints a grounded prompt without sending content to a model.',
    [
      s('22.1', 'Chunk and label documents', 'Split long documents into passages that can be ranked and fit in a prompt.', 'Preserve document ID and chunk position. The demo tokenizes each passage with [re.findall()](https://docs.python.org/3/library/re.html#re.findall).', 'Overlap can retain information that crosses a boundary.'),
      s('22.2', 'Weight terms and compare vectors', '[TF-IDF](https://scikit-learn.org/stable/modules/feature_extraction.html#tfidf-term-weighting) maps text to sparse lexical vectors, emphasizing terms that are less common across the corpus.', 'Vectorize query and chunks with the same vocabulary and weights.', '[Cosine similarity](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.pairwise.cosine_similarity.html) compares direction while discounting vector length.'),
      s('22.3', 'Retrieve top-k passages', 'Use [sorted()](https://docs.python.org/3/library/functions.html#sorted) to rank chunks by similarity, then retain only the strongest evidence.', 'Balance recall against the prompt budget.', 'Treat very low scores and empty matches as signals of missing evidence.'),
      s('22.4', 'Assemble context and ground answers', 'Supply labeled passages to the generation step and ask for evidence-backed claims.', 'Keep source text distinct from instructions.', 'Cite supporting passages and abstain on unsupported questions.'),
    ],
    [exercise('rag_retrieval.py', 'Retrieve and cite local passages', 'Rank local chunks using TF-IDF and cosine similarity, then build a cited prompt.',
      'Keep the best two passages with positive cosine similarity and skip passages with no matching evidence.',
      'Sort (score, source, text) tuples in descending order, then filter out zero scores before applying k.',
      `
from collections import Counter
from math import log, sqrt
import re

chunks = {"[1]": "The lab opens at ten on Sundays.",
          "[2]": "Sunday lab visitors must bring a student ID.",
          "[3]": "The cafe sells soup on Thursdays."}
question = "What do Sunday lab visitors need?"

def terms(text):
    return re.findall(r"[a-z]+", text.lower())

vocab = set(word for text in chunks.values() for word in terms(text))
idf = {word: 1 + log((len(chunks) + 1) /
       (1 + sum(word in terms(text) for text in chunks.values()))) for word in vocab}

def vector(text):
    return {word: count * idf[word] for word, count in sorted(Counter(terms(text)).items()) if word in idf}

def cosine(a, b):
    norm = sqrt(sum(x*x for x in a.values()) * sum(x*x for x in b.values()))
    return sum(x*b.get(word, 0) for word, x in a.items()) / norm if norm else 0.0

def retrieve(query, k):
    ranked = sorted(((cosine(vector(query), vector(text)), key, text)
                     for key, text in chunks.items()), reverse=True)
    return [(key, text) for score, key, text in ranked if score > 0][:k]

print("Answer from the following passages only; cite their labels or say evidence is missing.")
for key, text in retrieve(question, 2):
    print(key, text)
print("Question:", question)
`,
      '    return [(key, text) for score, key, text in ranked if score > 0][:k]',
      '    # TODO: retain at most k passages that share evidence with the query\n    return [(key, text) for score, key, text in ranked]',
      `
assert retrieve("Sunday lab visitors", 3) == [("[2]", chunks["[2]"]), ("[1]", chunks["[1]"])], "Rank matching passages by similarity and omit zero-score passages even with room for more."
assert retrieve("Sunday lab visitors", 1) == [("[2]", chunks["[2]"])], "Apply k to keep only the highest-ranked matches."
assert retrieve("quantum entanglement", 3) == [], "A no-match query should return no passages."
`)],
    [
      ['22.1', 'concept', 'Why preserve IDs while chunking documents?', ['So rank cannot change', 'So answers can cite the original passages', 'So chunk length is always one', 'So text need not be indexed'], 1, 'Chunk IDs trace evidence back to the corresponding source passage.'],
      ['22.2', 'mcq', 'Why does inverse document frequency downweight a term found in nearly every chunk?', ['Such a term is less useful for distinguishing passages', 'Such a term is always misspelled', 'It cannot occur in the query', 'All terms should receive the same weight'], 0, 'Terms present almost everywhere give less evidence that a specific document is relevant.'],
      ['22.3', 'code-output', 'Which passage ID ranks highest?', ['A', 'B', 'None', 'C'], 3, 'C has score 0.8, higher than A’s 0.2 and B’s 0.4.', 'scores = {"A": 0.2, "B": 0.4, "C": 0.8}\nprint(max(scores, key=scores.get))'],
      ['22.4', 'concept', 'What should the answer do if retrieved passages do not support a claim?', ['Cite the first passage anyway', 'Increase the claim’s confidence', 'Say the evidence is insufficient', 'Treat the question as a source'], 2, 'A grounded answer should not invent support or treat irrelevant context as evidence.'],
      ['22.4', 'mcq', 'Which prompt instruction best supports source-grounded answers?', ['Answer from supplied context and cite relevant labels', 'Invent a new source if the context is short', 'Ignore the provided passages', 'Always quote every passage regardless of relevance'], 0, 'Restricting evidence to the labeled context makes each claim easier to verify.'],
    ]),
]
