# Machine Learning Component: Skill Feature Vector Generation

This document details the design, mathematical formulation, and operational mechanics of the **Feature Generation Service** for the Skill Exchange Platform.

---

## 1. Overview & Objective

The primary objective of this component is to bridge relational user profiles with machine learning algorithms by converting discrete, categorical user skill information into **numerical binary feature vectors**.

In the Skill Exchange Platform, users interact across two complementary skill dimensions:
1. **Known Skills (Offered)**: Skills the user possesses and is able to teach.
2. **Wanted Skills (Learning Demands)**: Skills the user seeks to learn through exchanges.

By mapping these discrete sets into fixed-dimension numerical vectors in $\mathbb{R}^D$, we enable downstream mathematical operations such as:
- Vectorized similarity computations (cosine similarity, dot products).
- Clustering algorithms (e.g., K-Means, DBSCAN) for user segmentation.
- Collaborative filtering and hybrid recommendation models.

---

## 2. Mathematical Formulation

Let $V = (s_0, s_1, s_2, \dots, s_{D-1})$ be an ordered, immutable vocabulary containing $D$ unique skill tokens, where each skill token $s_i$ corresponds to an integer position index $i \in \{0, \dots, D-1\}$.

Given a user's skill set $S \subseteq \mathcal{U}$ (where $\mathcal{U}$ denotes the universe of all skill strings):

### Binary Feature Vector Definition
The feature vector $\mathbf{v} \in \{0, 1\}^D$ is defined component-wise as:

$$v_i = \begin{cases} 1 & \text{if } \text{norm}(s_i) \in \{\text{norm}(s) \mid s \in S\} \\ 0 & \text{otherwise} \end{cases}$$

where $\text{norm}(s)$ is a canonical normalization function defined as:
$$\text{norm}(s) = \text{lower}(\text{strip}(s))$$

### Inner Product as Overlapping Skill Count
For two binary skill vectors $\mathbf{a}, \mathbf{b} \in \{0, 1\}^D$ (e.g., User A's known skills and User B's wanted skills):

$$\langle \mathbf{a}, \mathbf{b} \rangle = \sum_{i=0}^{D-1} a_i \cdot b_i = |S_A \cap S_B|$$

The dot product directly equals the number of overlapping skills between what User A offers and what User B seeks to learn.

---

## 3. Canonical Skill Vocabulary & Positional Invariance

To guarantee consistency across all model inferences, the platform establishes a reference vocabulary:

| Vector Index | Canonical Skill Name | Category | Normalized Lookup Key |
| :---: | :--- | :--- | :--- |
| **0** | `Python` | Programming | `python` |
| **1** | `Java` | Programming | `java` |
| **2** | `SQL` | Database | `sql` |
| **3** | `React` | Web Development | `react` |
| **4** | `Machine Learning` | Artificial Intelligence | `machine learning` |
| **5** | `Docker` | DevOps | `docker` |

### Concrete Specification Example
Suppose the vocabulary is $V = [\text{Python}, \text{Java}, \text{SQL}, \text{React}, \text{Machine Learning}, \text{Docker}]$ ($D = 6$).

A user profile with known skills:
- **Python** $\rightarrow$ Index 0 $\rightarrow 1$
- **SQL** $\rightarrow$ Index 2 $\rightarrow 1$
- **React** $\rightarrow$ Index 3 $\rightarrow 1$

The resulting 6-dimensional binary vector is:

$$\mathbf{v} = [1, 0, 1, 1, 0, 0]$$

---

## 4. Engineering Architecture

The ML feature system is organized into three decoupled layers:

```
+------------------------------------------------------------------+
|                     Application Layer                           |
|      (Recommendation Service, API Endpoints, Matching Logic)     |
+------------------------------------------------------------------+
                                |
                                v
+------------------------------------------------------------------+
|                  app.services.FeatureService                     |
|  - High-level orchestrator for User models & DB queries          |
|  - Known skills vectorization, wanted skills vectorization       |
|  - Match analysis & compatibility metrics                        |
+------------------------------------------------------------------+
                                |
                                v
+------------------------------------------------------------------+
|                  app.ml.vectorizer.SkillVectorizer              |
|  - Scikit-learn BaseEstimator & TransformerMixin compatible      |
|  - 1D & 2D NumPy array generation (N x D)                       |
|  - Cosine & Jaccard similarity metrics                           |
+------------------------------------------------------------------+
                                |
                                v
+------------------------------------------------------------------+
|                  app.ml.vocabulary.SkillVocabulary              |
|  - Bidirectional index mapping (skill <-> index)                 |
|  - Case-insensitive & whitespace normalization                   |
|  - Database synchronization (PostgreSQL skills table)            |
+------------------------------------------------------------------+
```

---

## 5. Edge Cases & Robustness Rules

1. **Missing Skills / Empty Profiles**:
   - If a user has no known or wanted skills, or the input is `None` or `[]`, the service returns an **all-zeros vector** $\mathbf{0} \in \{0\}^D$:
     $$[0, 0, 0, 0, 0, 0]$$
   - No `IndexError` or `KeyError` is raised.

2. **Out-of-Vocabulary (OOV) Skills**:
   - If a user specifies a skill not present in the current vocabulary (e.g., `Ruby`, `Kubernetes`), the vectorizer safely skips it.
   - Vector dimensionality and existing index alignments remain completely invariant.

3. **Case-Insensitive & Whitespace Robustness**:
   - Inputs like `"  python  "`, `"PYTHON"`, and `"Python"` all resolve to the same normalized key `python` and the canonical index `0`.

4. **Deduplication**:
   - Duplicate entries in a user's skill list (e.g., `["Python", "python", "Python"]`) are idempotently marked with a single binary `1`, preventing integer overflow or multi-counting.

---

## 6. Usage Examples

### Example A: Basic Vector Generation via `FeatureService`

```python
from app.services.feature_service import FeatureService

# Initialize service (defaults to 6-skill canonical vocabulary)
feature_service = FeatureService()

# Vectorize known skills
known = ["Python", "SQL", "React"]
known_vec = feature_service.vectorize_known_skills(known, as_list=True)
print(known_vec)
# Output: [1, 0, 1, 1, 0, 0]

# Vectorize wanted skills
wanted = ["Machine Learning", "Docker"]
wanted_vec = feature_service.vectorize_wanted_skills(wanted, as_list=True)
print(wanted_vec)
# Output: [0, 0, 0, 0, 1, 1]
```

### Example B: Scikit-Learn Pipeline Integration

```python
from app.ml.vectorizer import SkillVectorizer

vectorizer = SkillVectorizer()

# Batch transform
user_profiles = [
    ["Python", "SQL", "React"],
    ["Java", "Docker"],
    [],
]

X = vectorizer.fit_transform(user_profiles)
print(X)
# Array shape: (3, 6)
# [[1, 0, 1, 1, 0, 0],
#  [0, 1, 0, 0, 0, 1],
#  [0, 0, 0, 0, 0, 0]]
```

### Example C: Evaluating User-User Match Compatibility

```python
user_a_known = [1, 0, 1, 1, 0, 0]   # Offers: Python, SQL, React
user_b_wanted = [1, 0, 1, 0, 0, 0]  # Wants: Python, SQL

match_result = feature_service.compute_exchange_match(user_a_known, user_b_wanted)
print(match_result)
# {
#   "overlapping_count": 2,
#   "overlapping_skills": ["Python", "SQL"],
#   "total_wanted": 2,
#   "match_percentage": 100.0,
#   "cosine_similarity": 0.8165,
#   "jaccard_similarity": 0.6667
# }
```

---

## 7. Future ML Roadmap

1. **Proficiency-Weighted Feature Vectors**: Replace binary flags with continuous proficiency weights:
   - Beginner: $0.33$
   - Intermediate: $0.67$
   - Advanced / Expert: $1.00$
2. **Dynamic Vocabulary Auto-Synchronization**: Background jobs updating `SkillVocabulary` when new taxonomy categories are approved in the Master Catalog.
3. **Dense Semantic Embeddings**: Integrating sentence-transformers or Gemini embeddings to capture semantic similarity between non-identical skills (e.g., `PostgreSQL` $\approx$ `MySQL`).

