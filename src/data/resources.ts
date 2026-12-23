import type { Resource } from './types'

const docs = (title: string, url: string, source: string): Resource => ({ title, url, kind: 'docs', source })
const article = (title: string, url: string, source: string): Resource => ({ title, url, kind: 'article', source })
const textbook = (chapter: string, title: string) =>
  article(title, `https://artint.info/3e/html/ArtInt3e.Ch${chapter}.html`, 'Poole & Mackworth')
const video = (id: string, title: string, source: string, note?: string): Resource =>
  ({ title, url: `https://www.youtube.com/watch?v=${id}`, kind: 'video', source, note })

export const resourcesBySlug: Partial<Record<string, Resource[]>> = {
  'python-for-ai': [
    docs('The Python Tutorial', 'https://docs.python.org/3/tutorial/', 'Python'),
    docs('AIPython: Python Code for Artificial Intelligence', 'https://artint.info/AIPython/', 'Poole & Mackworth'),
    video('JP7ITIXGpHk', 'CS50P - Lecture 0 - Functions, Variables', 'CS50'),
  ],
  'agent-architectures': [
    textbook('2', 'Agent Architectures and Hierarchical Control'),
    article('A Robust Layered Control System for a Mobile Robot', 'https://people.csail.mit.edu/brooks/papers/AIM-864.pdf', 'Rodney A. Brooks / MIT'),
    video('K6GNw6QUpR4', 'Lecture 2: Control Architectures', 'Prorok Lab'),
    video('dnidauuaWYU', 'ECE425 Lecture5-1: Hybrid Deliberative/Reactive Paradigm', 'Rose-Hulman Online'),
  ],
  'searching-for-solutions': [
    textbook('3', 'Searching for Solutions'),
    article('Introduction to the A* Algorithm', 'https://www.redblobgames.com/pathfinding/a-star/introduction.html', 'Red Blob Games'),
    video('WbzNRTTrX0g', "Search - Lecture 0 - CS50's Introduction to Artificial Intelligence with Python 2020", 'CS50',
      'Compare depth-first, breadth-first, and heuristic search.'),
  ],
  'reasoning-with-constraints': [
    textbook('4', 'Reasoning with Constraints'),
    article('Constraint Satisfaction Problems', 'https://inst.eecs.berkeley.edu/~cs188/textbook/csp/index.html', 'UC Berkeley CS 188'),
    video('81z2ANjQcH4', 'COMPSCI 188 - 2018-09-04 - Constraint Satisfaction Problems (CSPs) Part 1/2', 'Webcast Departmental'),
  ],
  'propositions-and-inference': [
    textbook('5', 'Propositions and Inference'),
    article('Knowledge: Propositional Logic and Inference', 'https://cs50.harvard.edu/ai/notes/1/', 'Harvard CS50 AI'),
    video('HWQLez87vqM', "Knowledge - Lecture 1 - CS50's Introduction to Artificial Intelligence with Python 2020", 'CS50'),
  ],
  'deterministic-planning': [
    textbook('6', 'Deterministic Planning'),
    docs('What Is PDDL?', 'https://planning.wiki/guide/whatis/pddl', 'Planning Wiki'),
    video('uFPx6yoXz1k', 'How to Model Classical Planning Problems with STRIPS', 'Thomas Nobes'),
    video('A-lVIDm_Urs', '4.1. AIPLAN - DWR Example', 'Open Education Edinburgh', 'Work through a dock-worker robot planning example.'),
  ],
  'supervised-machine-learning': [
    textbook('7', 'Supervised Machine Learning'),
    docs('Decision Trees', 'https://scikit-learn.org/stable/modules/tree.html', 'scikit-learn'),
    video('_L39rN6gz7Y', 'Decision and Classification Trees, Clearly Explained!!!', 'StatQuest with Josh Starmer'),
  ],
  'neural-networks': [
    textbook('8', 'Neural Networks and Deep Learning'),
    docs('Learn the Basics: Quickstart', 'https://docs.pytorch.org/tutorials/beginner/basics/quickstart_tutorial.html', 'PyTorch'),
    video('aircAruvnKk', 'But what is a neural network? | Deep learning chapter 1', '3Blue1Brown'),
    video('IHZwWFHWa-w', 'Gradient descent, how neural networks learn | Deep Learning Chapter 2', '3Blue1Brown'),
  ],
  'reasoning-with-uncertainty': [
    textbook('9', 'Reasoning with Uncertainty'),
    article('Uncertainty: Probability and Bayesian Networks', 'https://cs50.harvard.edu/ai/notes/2/', 'Harvard CS50 AI'),
    video('HZGCoVF3YvM', 'Bayes theorem, the geometry of changing beliefs', '3Blue1Brown'),
  ],
  'learning-with-uncertainty': [
    textbook('10', 'Learning with Uncertainty'),
    docs('Clustering', 'https://scikit-learn.org/stable/modules/clustering.html', 'scikit-learn'),
    video('4b5d3muPQmA', 'StatQuest: K-means clustering', 'StatQuest with Josh Starmer'),
  ],
  causality: [
    textbook('11', 'Causality'),
    article('Causal Inference: What If', 'https://miguelhernan.org/whatifbook', 'Hernán & Robins'),
    video('gRkUhg9Wb-I', '14. Causal Inference, Part 1', 'MIT OpenCourseWare'),
  ],
  preferences: [
    textbook('12.S1', 'Preferences and Utility'),
    article('Multi-criteria Analysis: A Manual', 'https://www.gov.uk/government/publications/multi-criteria-analysis-manual-for-making-government-policy', 'GOV.UK'),
    video('Kx8hpvhFm30', 'Multiple Criteria Decision Analysis Part II : Weighted Sum Model', 'Absent Data'),
  ],
  'planning-with-uncertainty': [
    textbook('12', 'Planning with Uncertainty'),
    article('Markov Decision Processes', 'https://inst.eecs.berkeley.edu/~cs188/textbook/mdp/index.html', 'UC Berkeley CS 188'),
    video('4LW3H_Jinr4', 'COMPSCI 188 - 2018-09-18 - Markov Decision Processes (MDPs) Part 1/2', 'Webcast Departmental'),
  ],
  'reinforcement-learning': [
    textbook('13', 'Reinforcement Learning'),
    article('Deep RL Course: Introduction to Q-Learning', 'https://huggingface.co/learn/deep-rl-course/unit2/introduction', 'Hugging Face'),
    video('0iqz4tcKN58', 'Q-Learning: Model Free Reinforcement Learning and Temporal Difference Learning', 'Steve Brunton'),
  ],
  'multiagent-systems': [
    textbook('14', 'Multiagent Systems'),
    article('Games', 'https://inst.eecs.berkeley.edu/~cs188/textbook/games/index.html', 'UC Berkeley CS 188'),
    video('STjW3eH0Cik', '6. Search: Games, Minimax, and Alpha-Beta', 'MIT OpenCourseWare'),
  ],
  'individuals-and-relations': [
    textbook('15', 'Individuals and Relations'),
    docs('Datalog Tutorial', 'https://souffle-lang.github.io/tutorial', 'Soufflé'),
    video('OEV_fJ-IaRI', 'Lecture 17-1 Why we need unification for first-order logic?', 'Automated Reasoning'),
  ],
  'knowledge-graphs': [
    textbook('16', 'Knowledge Graphs and Ontologies'),
    docs('Getting Started with RDFLib', 'https://rdflib.readthedocs.io/en/stable/gettingstarted/', 'RDFLib'),
    video('rswvs1jueL8', 'SPARQL: Querying a Knowledge Graph', 'Marc-André Léger, Ph. D.'),
  ],
  'relational-learning': [
    textbook('17', 'Relational Learning and Probabilistic Reasoning'),
    article('Collaborative Filtering: Matrix Factorization', 'https://developers.google.com/machine-learning/recommendation/collaborative/matrix', 'Google for Developers'),
    video('v90un9ALRzw', 'Content-based filtering & collaborative filtering (Building recommendation systems with TensorFlow)', 'TensorFlow'),
  ],
  numpy: [
    docs('NumPy: The Absolute Basics for Beginners', 'https://numpy.org/doc/stable/user/absolute_beginners.html', 'NumPy'),
    docs('Broadcasting', 'https://numpy.org/doc/stable/user/basics.broadcasting.html', 'NumPy'),
    video('GB9ByFAIAH4', 'Complete Python NumPy Tutorial (Creating Arrays, Indexing, Math, Statistics, Reshaping)', 'Keith Galli'),
  ],
  pandas: [
    docs('10 Minutes to pandas', 'https://pandas.pydata.org/docs/user_guide/10min.html', 'pandas'),
    docs('Merge, Join, Concatenate and Compare', 'https://pandas.pydata.org/docs/user_guide/merging.html', 'pandas'),
    video('2uvysYbKdjM', 'Complete Python Pandas Data Science Tutorial! (2025 Updated Edition)', 'Keith Galli'),
  ],
  'data-cleaning': [
    docs('Working with Missing Data', 'https://pandas.pydata.org/docs/user_guide/missing_data.html', 'pandas'),
    docs('Common Pitfalls and Recommended Practices', 'https://scikit-learn.org/stable/common_pitfalls.html', 'scikit-learn'),
    video('KdmPHEnPJPs', 'Python Pandas Tutorial (Part 9): Cleaning Data - Casting Datatypes and Handling Missing Values', 'Corey Schafer'),
  ],
  rag: [
    article('What Is Retrieval-Augmented Generation (RAG)?', 'https://www.ibm.com/think/topics/retrieval-augmented-generation', 'IBM'),
    docs('TF–IDF Term Weighting', 'https://scikit-learn.org/stable/modules/feature_extraction.html#tfidf-term-weighting', 'scikit-learn'),
    video('T-D1OfcDW1M', 'What is Retrieval-Augmented Generation (RAG)?', 'IBM Technology'),
  ],
}
