# Skill Exchange Platform - Machine Learning & Feature Engineering Module

This module converts user skill information into numerical binary feature vectors for machine learning models, clustering algorithms, and recommendation systems.

## Module Structure

- **`vocabulary.py`**: `SkillVocabulary` class that maintains deterministic, case-insensitive mapping between skills and vector positions.
- **`vectorizer.py`**: `SkillVectorizer` class compatible with scikit-learn transformers and NumPy arrays.
- **`app.services.feature_service`**: High-level `FeatureService` for orchestrating feature generation with `User` models and PostgreSQL database sessions.

## Quick Usage

```python
from app.services.feature_service import FeatureService

service = FeatureService()

# Prompt example:
# User knows: Python, SQL, React
# Complete vocabulary: [Python, Java, SQL, React, Machine Learning, Docker]
vector = service.vectorize_known_skills(["Python", "SQL", "React"], as_list=True)
assert vector == [1, 0, 1, 1, 0, 0]
```

For full mathematical documentation and design specifications, see:
[`backend/docs/ML_FEATURE_VECTORIZATION.md`](../docs/ML_FEATURE_VECTORIZATION.md).

