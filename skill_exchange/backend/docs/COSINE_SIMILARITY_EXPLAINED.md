# Cosine Similarity in the Skill Exchange Recommendation System
### A Simple Guide for College Project Presentation, Viva & Reports

---

## 1. What is Cosine Similarity? (The Intuition)

Imagine two arrows pointing from the same starting point:
- If both arrows point in the **exact same direction**, the angle between them is **$0^\circ$**, and $\cos(0^\circ) = \mathbf{1.0}$ (a **100% match**).
- If the arrows point in **completely different directions** (perpendicular, $90^\circ$), $\cos(90^\circ) = \mathbf{0.0}$ (a **0% match**).

In our **Skill Exchange Platform**, each user's skill set is converted into an arrow (vector) of numbers (`1`s and `0`s). We use **Cosine Similarity** from **scikit-learn** to measure how close a candidate mentor's **known skills** are to what the current user **wants to learn**.

---

## 2. The Formula Explained Simply

$$\text{Cosine Similarity}(\mathbf{A}, \mathbf{B}) = \frac{\mathbf{A} \cdot \mathbf{B}}{\|\mathbf{A}\| \times \|\mathbf{B}\|}$$

Where:
1. **$\mathbf{A} \cdot \mathbf{B}$ (Dot Product)**: 
   Because our vectors only contain `1`s and `0`s, multiplying matching elements and adding them up simply counts the **number of shared skills**!
2. **$\|\mathbf{A}\|$ and $\|\mathbf{B}\|$ (Vector Magnitudes / Lengths)**: 
   The square root of the number of skills each person listed: $\sqrt{\text{count of skills}}$.
   This acts as a normalizer so users who list 50 random skills don't unfairly dominate the results.

---

## 3. Step-by-Step Walkthrough with the Project Example

### The Scenario
Suppose our complete system vocabulary has **6 skills**:

| Index | Skill Name |
| :---: | :--- |
| **0** | `Python` |
| **1** | `Java` |
| **2** | `SQL` |
| **3** | `React` |
| **4** | `Machine Learning` (ML) |
| **5** | `Docker` |

#### Step 1: Generate the Vectors
- **Current User Wants**: `Python`, `SQL`, `ML`
  - Python (index 0) = 1
  - Java (index 1) = 0
  - SQL (index 2) = 1
  - React (index 3) = 0
  - ML (index 4) = 1
  - Docker (index 5) = 0
  
  $$\mathbf{u}_{\text{wanted}} = [1, 0, 1, 0, 1, 0]$$

- **Other User Knows**: `Python`, `SQL`, `Java`
  - Python (index 0) = 1
  - Java (index 1) = 1
  - SQL (index 2) = 1
  - React (index 3) = 0
  - ML (index 4) = 0
  - Docker (index 5) = 0
  
  $$\mathbf{v}_{\text{known}} = [1, 1, 1, 0, 0, 0]$$

---

#### Step 2: Calculate the Dot Product (Overlapping Skills)
Multiply elements position-by-position:
- Index 0: $1 \times 1 = 1$ (Both have Python)
- Index 1: $0 \times 1 = 0$
- Index 2: $1 \times 1 = 1$ (Both have SQL)
- Index 3: $0 \times 0 = 0$
- Index 4: $1 \times 0 = 0$
- Index 5: $0 \times 0 = 0$

$$\mathbf{u} \cdot \mathbf{v} = 1 + 0 + 1 + 0 + 0 + 0 = \mathbf{2}$$

There are **2 overlapping skills**: `Python` and `SQL`.

---

#### Step 3: Calculate the Vector Magnitudes (Lengths)
$$\|\mathbf{u}_{\text{wanted}}\| = \sqrt{1^2 + 0^2 + 1^2 + 0^2 + 1^2 + 0^2} = \sqrt{3} \approx 1.732$$

$$\|\mathbf{v}_{\text{known}}\| = \sqrt{1^2 + 1^2 + 1^2 + 0^2 + 0^2 + 0^2} = \sqrt{3} \approx 1.732$$

---

#### Step 4: Calculate the Cosine Similarity Score
$$\text{Cosine Similarity} = \frac{2}{\sqrt{3} \times \sqrt{3}} = \frac{2}{3} \approx \mathbf{0.6667}$$

- **Score between 0 and 1**: `0.6667`
- **Percentage representation**: $0.6667 \times 100\% = \mathbf{66.67\%}$
- **Identified matching skills**: `["Python", "SQL"]`
- **Explainable reason for the user**:
  > *"Knows Python and SQL, which you want to learn."*

---

## 4. Key Rules & Edge Cases Handled in the Code

| Requirement | Implementation in Project | Why it Matters |
| :--- | :--- | :--- |
| **Range $[0, 1]$** | Guarded by `max(0.0, min(1.0, score))` | Cosine of binary vectors cannot be negative. |
| **Missing Skills** | Returns `0.0` if any vector is all-zeros | Prevents divide-by-zero errors when a user hasn't added skills yet. |
| **Explainability** | Separate `matching_skills` list | Users want to know *why* a person was recommended, not just a raw number. |
| **Exclude Self** | Filtered by `User.id != current_user_id` | You should never be recommended to exchange skills with yourself. |
| **Filter Blocked / Inactive** | `is_active == True` and `is_blocked == False` | Protects users from connecting with banned or deactivated accounts. |

---

## 5. College Viva / Exam Q&A Cheat Sheet

### Q1: Why use Cosine Similarity instead of Euclidean Distance?
> **Answer**: Euclidean distance measures the physical distance between points and suffers when vectors have different lengths. For example, if User A lists 1 skill and User B lists 10 skills, Euclidean distance considers them very far apart even if that 1 skill matches. Cosine similarity only measures the **direction (angle)**, focusing on whether the skills overlap regardless of total profile length.

### Q2: Why use scikit-learn?
> **Answer**: `sklearn.metrics.pairwise.cosine_similarity` is highly optimized in C/NumPy, handles multi-dimensional arrays efficiently, and is an industry-standard library for machine learning.

### Q3: What happens if two users have no skills in common?
> **Answer**: Their vectors are orthogonal (at $90^\circ$). The dot product is `0`, so Cosine Similarity is `0.0` (0%).

### Q4: Can Cosine Similarity be negative in our system?
> **Answer**: No. Because our skill vectors are binary (`0` or `1`), all numbers are non-negative. Therefore, the angle is always between $0^\circ$ and $90^\circ$, meaning the cosine is always between `0.0` and `1.0`.

