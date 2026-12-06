# Integrated ML Recommendation Pipeline Specification

## 1. Executive Summary

The **Skill Exchange Recommendation System** connects learners and teachers through an explainable, deterministic Machine Learning matching pipeline. Rather than treating peer matching as a deep-learning "black box," the system uses **Vector Space Modeling**, **scikit-learn Cosine Similarity**, and **Reciprocal Barter Weighting**.

Every recommendation includes a human-readable explanation justifying why two users are matched, highlighting the skills each user can teach and learn from the other.

---

## 2. The 14-Step Recommendation Pipeline

```mermaid
flowchart TD
    S1["1. Get Current User"] --> S2["2. Fetch Current User's Known Skills"]
    S2 --> S3["3. Fetch Current User's Wanted Skills"]
    S3 --> S4["4. Query All Candidate Users in DB"]
    S4 --> S5["5. Exclude Current User (Self-filter)"]
    S5 --> S6["6. Exclude Inactive & Blocked Users"]
    S6 --> S7["7. Generate Binary Skill Feature Vectors"]
    S7 --> S8["8. Calculate Directional Skill Overlaps"]
    S8 --> S9["9. Calculate Cosine Similarities (scikit-learn)"]
    S9 --> S10["10. Evaluate Reciprocal Barter Criteria"]
    S10 --> S11["11. Compute Final Recommendation Score"]
    S11 --> S12["12. Rank Candidates (Reciprocal first, then score)"]
    S12 --> S13["13. Slice Top-K Recommendations"]
    S13 --> S14["14. Generate Human-Readable Explanation"]
```

### Detailed Pipeline Breakdown:

1. **Step 1: Get Current User**
   - Retrieve the authenticated user from the session / JWT token (`GET /api/recommendations`).
   - If user is inactive or blocked, raise HTTP 403.

2. **Step 2: Get Current User's Known Skills**
   - Query `user_skills` joined with `skills` where `skill_type = 'known'`.
   - Normalize skill names (lowercase, stripped whitespace, canonical synonyms such as `"ml"` $\rightarrow$ `"machine learning"`).

3. **Step 3: Get Current User's Wanted Skills**
   - Query `user_skills` where `skill_type = 'wanted'`.
   - If the user has specified 0 wanted skills, return an empty recommendation list immediately since there is no learning target.

4. **Step 4: Find Candidate Users**
   - Retrieve all candidate users from the database who have registered skills.

5. **Step 5: Remove Current User**
   - Filter candidates where `candidate.id == current_user.id` to prevent self-recommendations.

6. **Step 6: Remove Blocked & Inactive Users**
   - Filter candidates where `candidate.is_active == False` or `candidate.is_blocked == True`.

7. **Step 7: Generate Skill Features**
   - Use `SkillVocabulary` to map canonical skill names into unique index positions $[0, 1, \dots, N-1]$.
   - Transform skills into binary vectors $\mathbf{v} \in \{0, 1\}^N$:
     - $\mathbf{u}_{\text{wanted}}$: Current user's learning wishlist.
     - $\mathbf{u}_{\text{known}}$: Current user's teaching catalog.
     - $\mathbf{c}_{\text{known}}$: Candidate's teaching catalog.
     - $\mathbf{c}_{\text{wanted}}$: Candidate's learning wishlist.

8. **Step 8: Calculate Skill Overlap**
   - **Learning Overlap**: $\text{Skills}_{\text{learn}} = \text{Wanted}(U) \cap \text{Known}(C)$
   - **Teaching Overlap**: $\text{Skills}_{\text{teach}} = \text{Known}(U) \cap \text{Wanted}(C)$
   - If $\text{Skills}_{\text{learn}} = \emptyset$ and $S_{\text{learn}} = 0$, the candidate cannot teach the user anything wanted; candidate is discarded.

9. **Step 9: Calculate Cosine Similarity**
   - Using `sklearn.metrics.pairwise.cosine_similarity`:
     $$S_{\text{learn}} = \cos(\mathbf{u}_{\text{wanted}}, \mathbf{c}_{\text{known}}) = \frac{\mathbf{u}_{\text{wanted}} \cdot \mathbf{c}_{\text{known}}}{\|\mathbf{u}_{\text{wanted}}\| \|\mathbf{c}_{\text{known}}\|}$$
     $$S_{\text{teach}} = \cos(\mathbf{u}_{\text{known}}, \mathbf{c}_{\text{wanted}}) = \frac{\mathbf{u}_{\text{known}} \cdot \mathbf{c}_{\text{wanted}}}{\|\mathbf{u}_{\text{known}}\| \|\mathbf{c}_{\text{wanted}}\|}$$
   - Guarded against zero-magnitude division (returns `0.0` if any vector is all-zeros).

10. **Step 10: Calculate Reciprocal Matching Where Possible**
    - A pair is flagged as `reciprocal_match = True` if and only if:
      $$\text{len}(\text{Skills}_{\text{learn}}) > 0 \quad \text{AND} \quad \text{len}(\text{Skills}_{\text{teach}}) > 0$$
    - If either direction is empty, `reciprocal_match = False` (one-way match).

11. **Step 11: Generate Final Recommendation Score**
    - The composite similarity score combines learning intent ($60\%$) and teaching reciprocity ($40\%$):
      $$\text{similarity\_score} = 0.6 \times S_{\text{learn}} + 0.4 \times S_{\text{teach}} \in [0.0, 1.0]$$
    - Scaled to a human-friendly percentage:
      $$\text{final\_recommendation\_score} = \text{round}(\text{similarity\_score} \times 100, 2) \in [0.0, 100.0]$$

12. **Step 12: Rank Candidates**
    - Candidates are sorted with a multi-key descending comparator:
      1. `reciprocal_match` (True before False: two-way barter partners are prioritized).
      2. `final_recommendation_score` (higher similarity first).
      3. `teaching_score` (candidates who want more of what you teach).

13. **Step 13: Return Top Recommendations**
    - Apply pagination / limit (default `limit = 10`).

14. **Step 14: Generate Human-Readable Explanation**
    - Synthesize natural English explaining the exact exchange:
      - **Two-way Reciprocal Match**:
        `"This user knows Python and SQL, which you want to learn. You also know Java, which this user wants to learn."`
      - **One-way Match**:
        `"This user knows Python and SQL, which you want to learn."`

---

## 3. Mathematical Formulation & Weighting Rationale

### Why 60% Learning / 40% Teaching?

In a skill exchange platform, users visit primarily to find someone who can teach them what they want to learn. Therefore:
- **Learning Intent ($w_{\text{learn}} = 0.6$)**: Represents the primary query objective. If a candidate cannot teach what the user wants, no exchange can initiate.
- **Teaching Incentive ($w_{\text{teach}} = 0.4$)**: Represents the candidate's motivation to accept the exchange request. If the user can teach what the candidate seeks, acceptance probability is maximized.
- **Reciprocal Prioritization**: Even if a one-way candidate has a slightly higher $S_{\text{learn}}$, two-way reciprocal partners are ranked higher because mutually beneficial exchanges achieve significantly higher retention and session completion rates.

---

## 4. API Output Contract

The JSON payload returned by `GET /api/recommendations` adheres to the following contract:

```json
[
  {
    "id": 2,
    "user_id": 2,
    "name": "Jane Smith",
    "email": "jane@example.com",
    "bio": "Full stack engineer interested in data science.",
    "profile_information": {
      "id": 2,
      "name": "Jane Smith",
      "email": "jane@example.com",
      "bio": "Full stack engineer interested in data science.",
      "avatar_url": null,
      "rating": 4.9,
      "review_count": 14
    },
    "matching_skills": ["Python", "SQL"],
    "learning_match": {
      "score": 0.8165,
      "matching_skills": ["Python", "SQL"],
      "explanation": "Jane Smith can teach you Python, SQL"
    },
    "teaching_match": {
      "score": 0.7071,
      "matching_skills": ["Java"],
      "explanation": "You can teach Jane Smith Java"
    },
    "reciprocal_match": true,
    "similarity_score": 0.7727,
    "final_recommendation_score": 77.27,
    "recommendation_score": 77.27,
    "match_score": 66.7,
    "explanation": "Reciprocal match: This user knows Python and SQL, which you want to learn. You also know Java, which this user wants to learn."
  }
]
```

### Required Fields Checklist:
- [x] `user id` (`id` / `user_id`)
- [x] `name`
- [x] `profile information` (`profile_information`)
- [x] `matching skills` (`matching_skills`)
- [x] `learning match` (`learning_match`)
- [x] `teaching match` (`teaching_match`)
- [x] `similarity score` (`similarity_score`)
- [x] `final recommendation score` (`final_recommendation_score`)
- [x] `explanation` (`explanation`)

---

## 5. Test Suite Verification

The pipeline is validated by automated test suites in `backend/tests/`:

| Test Suite | Purpose | Tests | Status |
|:---|:---|:---:|:---:|
| `test_feature_service.py` | Vocabulary indexing & binary vector generation | 27 | Passed |
| `test_cosine_recommendations.py` | scikit-learn cosine similarity & zero vector handling | 10 | Passed |
| `test_reciprocal_matching.py` | Two-way vs. one-way vs. partial match logic | 6 | Passed |
| `test_recommendations.py` | Core recommendation service rules & filters | 17 | Passed |
| `test_ml_recommendation_pipeline.py` | Full 14-step integrated pipeline & HTTP API contract | 4 | Passed |
| **Total Recommendation/ML Tests** | | **64** | **100% Passed** |

