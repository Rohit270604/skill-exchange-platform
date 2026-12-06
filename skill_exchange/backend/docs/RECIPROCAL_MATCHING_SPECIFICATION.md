# Reciprocal Skill Exchange Matching & Scoring Specification

This document details the mathematical design, weighting rationale, and operational mechanics of the **Reciprocal (Two-Way) Skill Exchange Matching System**.

---

## 1. Problem Definition & Motivation

In traditional recommendation systems, matching is often **one-directional** (e.g., matching a learner to a teacher or an employer to a candidate). However, in a **Peer-to-Peer Skill Barter Platform**:
- Users do not pay money for lessons; they **exchange skills**.
- A successful transaction requires **double coincidence of wants**:
  1. **Direction 1 (Learning)**: User A wants skills that User B can teach.
  2. **Direction 2 (Teaching)**: User B wants skills that User A can teach.

When both directions are satisfied, the exchange is **reciprocal** (a win-win exchange), resulting in significantly higher connection acceptance rates and platform engagement.

---

## 2. Mathematical Formulation

Let the skill universe be represented by a fixed vocabulary $V$ of dimension $D$.

For any two users $A$ and $B$, their profiles consist of two binary skill vectors:
- $\mathbf{k}_A, \mathbf{k}_B \in \{0, 1\}^D$: Binary vectors of **Known (Offered) Skills**.
- $\mathbf{w}_A, \mathbf{w}_B \in \{0, 1\}^D$: Binary vectors of **Wanted (Learning Goal) Skills**.

### Direction 1: Learning Match ($A \leftarrow B$)
Measures how effectively Candidate $B$ can teach User $A$:

$$\text{learning\_skills} = W_A \cap K_B$$

$$S_{\text{learn}} = \text{CosineSimilarity}(\mathbf{w}_A, \mathbf{k}_B) = \frac{\mathbf{w}_A \cdot \mathbf{k}_B}{\|\mathbf{w}_A\| \|\mathbf{k}_B\|}$$

### Direction 2: Teaching Match ($A \rightarrow B$)
Measures how effectively User $A$ can teach Candidate $B$ in return:

$$\text{teaching\_skills} = K_A \cap W_B$$

$$S_{\text{teach}} = \text{CosineSimilarity}(\mathbf{k}_A, \mathbf{w}_B) = \frac{\mathbf{k}_A \cdot \mathbf{w}_B}{\|\mathbf{k}_A\| \|\mathbf{w}_B\|}$$

### Reciprocal Match Flag
$$\text{reciprocal\_match} = \begin{cases} \text{True} & \text{if } |W_A \cap K_B| > 0 \;\land\; |K_A \cap W_B| > 0 \\ \text{False} & \text{otherwise} \end{cases}$$

---

## 3. Transparent Scoring Formula & Weight Rationale

$$\mathbf{\text{similarity\_score}} = \left(w_{\text{learn}} \times S_{\text{learn}}\right) + \left(w_{\text{teach}} \times S_{\text{teach}}\right)$$

$$\mathbf{\text{recommendation\_score}} = \text{similarity\_score} \times 100$$

### Weighting Rationale ($w_{\text{learn}} = 0.6$, $w_{\text{teach}} = 0.4$)

| Parameter | Value | Transparent Engineering Rationale |
| :--- | :---: | :--- |
| **$w_{\text{learn}}$ (Learning Weight)** | **$0.6$ (60%)** | **Primary Search Intent**: When User A accesses recommendations, their immediate goal is finding a mentor for their own learning goals. If a candidate cannot teach them anything ($S_{\text{learn}} = 0$), the primary user intent fails. Therefore, learning satisfaction carries the majority weight. |
| **$w_{\text{teach}}$ (Teaching Weight)** | **$0.4$ (40%)** | **Exchange Incentive**: In peer barter, connection requests are 3x more likely to be accepted when the recipient also gains skills in return. A 40% weight significantly boosts reciprocal matches to the top of rankings without eliminating generous one-way volunteer mentors. |
| **Sum of Weights** | **$1.0$ (100%)** | Guarantees $\text{similarity\_score} \in [0.0, 1.0]$ and $\text{recommendation\_score} \in [0.0, 100.0]$. |

---

## 4. The Four Core Match Scenarios

### Scenario 1: Two-Way Match (Full Reciprocal)
```
User A:  Knows: [Python, SQL]  |  Wants: [Java, React]
User B:  Knows: [Java, React]  |  Wants: [Python, SQL]
```
- $S_{\text{learn}} = \frac{2}{\sqrt{2} \times \sqrt{2}} = 1.0$ (100%) $\rightarrow$ Learning skills: `["Java", "React"]`
- $S_{\text{teach}} = \frac{2}{\sqrt{2} \times \sqrt{2}} = 1.0$ (100%) $\rightarrow$ Teaching skills: `["Python", "SQL"]`
- `reciprocal_match` = **True**
- `similarity_score` = $(0.6 \times 1.0) + (0.4 \times 1.0) = \mathbf{1.0}$
- `recommendation_score` = $\mathbf{100.0}$
- **Explanation**: *"Reciprocal match: User B can teach you Java and React, and you can teach them Python and SQL in return."*

---

### Scenario 2: One-Way Match (Volunteer / Asymmetric Mentor)
```
User A:  Knows: [Python, SQL]  |  Wants: [Java, React]
User B:  Knows: [Java, React]  |  Wants: [Docker]
```
- $S_{\text{learn}} = 1.0$ (100%) $\rightarrow$ Learning skills: `["Java", "React"]`
- $S_{\text{teach}} = 0.0$ (0%) $\rightarrow$ Teaching skills: `[]` (User A does not know Docker)
- `reciprocal_match` = **False**
- `similarity_score` = $(0.6 \times 1.0) + (0.4 \times 0.0) = \mathbf{0.6}$
- `recommendation_score` = $\mathbf{60.0}$
- **Explanation**: *"One-way match: User B can teach you Java and React, but is not currently seeking any skills you offer."*

---

### Scenario 3: Partial Match (Subsets in Both Directions)
```
User A:  Knows: [Python, SQL]   |  Wants: [Java, React]
User B:  Knows: [Java, Docker]  |  Wants: [Python]
```
- $S_{\text{learn}} = \frac{1}{\sqrt{2} \times \sqrt{2}} = 0.5$ (50%) $\rightarrow$ Learning skills: `["Java"]`
- $S_{\text{teach}} = \frac{1}{\sqrt{2} \times \sqrt{1}} \approx 0.7071$ (70.71%) $\rightarrow$ Teaching skills: `["Python"]`
- `reciprocal_match` = **True** (Both directions have $\ge 1$ matching skill)
- `similarity_score` = $(0.6 \times 0.5) + (0.4 \times 0.7071) = 0.30 + 0.2828 = \mathbf{0.5828}$
- `recommendation_score` = $\mathbf{58.28}$
- **Explanation**: *"Reciprocal match: User B can teach you Java, and you can teach them Python in return."*

---

### Scenario 4: No Match (Disjoint Profiles)
```
User A:  Knows: [Python, SQL]  |  Wants: [Java, React]
User B:  Knows: [Docker]       |  Wants: [Machine Learning]
```
- $S_{\text{learn}} = 0.0$, $S_{\text{teach}} = 0.0$
- `reciprocal_match` = **False**
- `similarity_score` = $\mathbf{0.0}$
- `recommendation_score` = $\mathbf{0.0}$
- **Explanation**: *"No matching skills found between your profiles."*

---

## 5. Output Data Contract

Each recommendation record delivers the following standardized structure:

| Field Name | Type | Description | Example |
| :--- | :--- | :--- | :--- |
| `teaching_match` | `dict` | Details on skills User A can teach candidate | `{"skills": ["Python", "SQL"], "count": 2, "score": 1.0, "percentage": 100.0}` |
| `learning_match` | `dict` | Details on skills candidate can teach User A | `{"skills": ["Java", "React"], "count": 2, "score": 1.0, "percentage": 100.0}` |
| `reciprocal_match` | `bool` | `True` if both learning and teaching overlaps exist | `True` |
| `matching_skills` | `list[str]` | Canonical list of skills candidate offers to User A | `["Java", "React"]` |
| `similarity_score` | `float` | Directional weighted cosine similarity in $[0.0, 1.0]$ | `1.0` |
| `recommendation_score` | `float` | Overall reciprocal score in $[0.0, 100.0]$ | `100.0` |
| `explanation` | `str` | Transparent human-readable explanation | *"Reciprocal match: User B can teach you Java and React..."* |

