from typing import Any, Iterable, List, Optional, Sequence, Union
from fastapi import HTTPException, status
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity as sklearn_cosine_similarity
from sqlalchemy.orm import Session

from app.models.profile import Profile
from app.models.skill import Skill, UserSkill
from app.models.user import User
from app.ml.vocabulary import SkillVocabulary
from app.services.feature_service import FeatureService


class RecommendationService:

    @staticmethod
    def calculate_match_score(matching_count: int, total_wanted: int) -> float:
        if total_wanted <= 0 or matching_count <= 0:
            return 0.0
        return round((matching_count / total_wanted) * 100, 2)

    @staticmethod
    def calculate_cosine_similarity(
        vec_a: Union[np.ndarray, Sequence[int]],
        vec_b: Union[np.ndarray, Sequence[int]],
    ) -> float:
        """
        Calculate cosine similarity between two numerical vectors using scikit-learn.

        Formula:
            Cosine Similarity = (A . B) / (||A|| * ||B||)

        Returns:
            Float in [0.0, 1.0] rounded to 4 decimal places.
            Returns 0.0 if either vector has zero magnitude (e.g. empty skills).
        """
        a = np.asarray(vec_a, dtype=float).reshape(1, -1)
        b = np.asarray(vec_b, dtype=float).reshape(1, -1)
        norm_a = np.linalg.norm(a)
        norm_b = np.linalg.norm(b)
        if norm_a == 0.0 or norm_b == 0.0:
            return 0.0
        sim = float(sklearn_cosine_similarity(a, b)[0][0])
        bounded = max(0.0, min(1.0, sim))
        return round(bounded, 4)

    @staticmethod
    def calculate_cosine_percentage(cosine_score: float) -> float:
        """Convert a cosine similarity score (0.0 to 1.0) to a percentage (0.0 to 100.0)."""
        return round(float(cosine_score) * 100, 2)

    @classmethod
    def compare_user_skills_cosine(
        cls,
        current_user_wanted_skills: List[str],
        other_user_known_skills: List[str],
        vocabulary: Optional[Union[SkillVocabulary, Iterable[str]]] = None,
    ) -> dict[str, Any]:
        """
        Compare current user's wanted skills with another user's known skills
        using numerical feature vectors and scikit-learn cosine similarity.

        Returns:
            Dict containing binary vectors, cosine similarity score (0.0 to 1.0),
            percentage, and explicitly identified matching skills.
        """
        feature_service = FeatureService(vocabulary=vocabulary)
        wanted_vector = feature_service.vectorize_wanted_skills(
            current_user_wanted_skills, as_list=False
        )
        known_vector = feature_service.vectorize_known_skills(
            other_user_known_skills, as_list=False
        )

        cosine_sim = cls.calculate_cosine_similarity(wanted_vector, known_vector)
        cosine_pct = cls.calculate_cosine_percentage(cosine_sim)

        # Identify matching skills separately
        overlap_mask = (np.asarray(wanted_vector) > 0) & (np.asarray(known_vector) > 0)
        matching_skills = [
            feature_service.vocabulary.get_skill(idx)
            for idx, has_overlap in enumerate(overlap_mask)
            if has_overlap and feature_service.vocabulary.get_skill(idx) is not None
        ]

        return {
            "wanted_skills": current_user_wanted_skills,
            "known_skills": other_user_known_skills,
            "wanted_vector": wanted_vector.tolist(),
            "known_vector": known_vector.tolist(),
            "cosine_similarity": cosine_sim,
            "cosine_similarity_percentage": cosine_pct,
            "matching_skills": matching_skills,
            "matching_skills_count": len(matching_skills),
        }

    @staticmethod
    def _format_skill_list(skills: Sequence[str]) -> str:
        """Format a list of skill names into a natural English clause."""
        cleaned = [s for s in skills if s]
        if not cleaned:
            return ""
        if len(cleaned) == 1:
            return cleaned[0]
        if len(cleaned) == 2:
            return f"{cleaned[0]} and {cleaned[1]}"
        return f"{', '.join(cleaned[:-1])}, and {cleaned[-1]}"

    @classmethod
    def build_reciprocal_explanation(
        cls,
        user_name: str,
        learning_skills: Sequence[str],
        teaching_skills: Sequence[str],
        reciprocal_match: bool,
    ) -> str:
        """
        Build transparent, human-readable explanations of match directionality.
        """
        learn_text = cls._format_skill_list(learning_skills)
        teach_text = cls._format_skill_list(teaching_skills)

        if reciprocal_match:
            return (
                f"Reciprocal match: This user knows {learn_text}, which you want to learn. "
                f"You also know {teach_text}, which this user wants to learn."
            )
        elif learning_skills:
            return (
                f"One-way match: This user knows {learn_text}, which you want to learn."
            )
        elif teaching_skills:
            return (
                f"One-way match: You know {teach_text}, which this user wants to learn."
            )
        return "No matching skills found between your profiles."

    @classmethod
    def calculate_reciprocal_match(
        cls,
        user_a_known: Sequence[str],
        user_a_wanted: Sequence[str],
        user_b_known: Sequence[str],
        user_b_wanted: Sequence[str],
        vocabulary: Optional[Union[SkillVocabulary, Iterable[str]]] = None,
        learning_weight: float = 0.6,
        teaching_weight: float = 0.4,
        user_b_name: str = "User B",
    ) -> dict[str, Any]:
        """
        Evaluate reciprocal skill exchange compatibility between User A and User B.

        Formula & Weights Rationale:
        - learning_weight (0.6 / 60%): Primary user search intent. Measures how well
          User B satisfies User A's desired learning skills.
        - teaching_weight (0.4 / 40%): Reciprocity incentive. Measures whether User A can
          teach skills User B desires in return, significantly boosting mutual barter appeal.
        - Weights sum to 1.0, ensuring similarity_score is strictly in [0.0, 1.0]
          and recommendation_score is strictly in [0.0, 100.0].

        Returns:
            Dict with teaching_match, learning_match, reciprocal_match, matching_skills,
            similarity_score, recommendation_score, and explanation.
        """
        feature_service = FeatureService(vocabulary=vocabulary)
        vocab = feature_service.vocabulary

        # Convert to binary vectors
        w_a = feature_service.vectorize_wanted_skills(user_a_wanted, as_list=False)
        k_b = feature_service.vectorize_known_skills(user_b_known, as_list=False)
        k_a = feature_service.vectorize_known_skills(user_a_known, as_list=False)
        w_b = feature_service.vectorize_wanted_skills(user_b_wanted, as_list=False)

        # Learning direction: User A learns from User B (w_a vs k_b)
        s_learn = cls.calculate_cosine_similarity(w_a, k_b)
        p_learn = cls.calculate_cosine_percentage(s_learn)
        overlap_learn = (np.asarray(w_a) > 0) & (np.asarray(k_b) > 0)
        learning_skills = sorted([
            vocab.get_skill(idx)
            for idx, matches in enumerate(overlap_learn)
            if matches and vocab.get_skill(idx) is not None
        ])

        # Teaching direction: User A teaches User B (k_a vs w_b)
        s_teach = cls.calculate_cosine_similarity(k_a, w_b)
        p_teach = cls.calculate_cosine_percentage(s_teach)
        overlap_teach = (np.asarray(k_a) > 0) & (np.asarray(w_b) > 0)
        teaching_skills = sorted([
            vocab.get_skill(idx)
            for idx, matches in enumerate(overlap_teach)
            if matches and vocab.get_skill(idx) is not None
        ])

        # Two-way reciprocal match flag
        reciprocal_match = bool(len(learning_skills) > 0 and len(teaching_skills) > 0)

        # Combined similarity score and recommendation score
        raw_sim = (learning_weight * s_learn) + (teaching_weight * s_teach)
        similarity_score = round(max(0.0, min(1.0, float(raw_sim))), 4)
        recommendation_score = round(similarity_score * 100, 2)

        explanation = cls.build_reciprocal_explanation(
            user_name=user_b_name,
            learning_skills=learning_skills,
            teaching_skills=teaching_skills,
            reciprocal_match=reciprocal_match,
        )

        return {
            "teaching_match": {
                "skills": teaching_skills,
                "count": len(teaching_skills),
                "score": s_teach,
                "percentage": p_teach,
            },
            "learning_match": {
                "skills": learning_skills,
                "count": len(learning_skills),
                "score": s_learn,
                "percentage": p_learn,
            },
            "reciprocal_match": reciprocal_match,
            "matching_skills": learning_skills,
            "similarity_score": similarity_score,
            "recommendation_score": recommendation_score,
            "explanation": explanation,
        }

    @staticmethod
    def build_recommendation_reason(
        name: str = "",
        matching_skills: Optional[list[str]] = None,
        match_count: int = 0,
        total_wanted: int = 0,
        match_score: float = 0.0,
    ) -> str:
        if not matching_skills or match_count <= 0:
            return "No matching skills found."

        if len(matching_skills) == 1:
            skills_text = matching_skills[0]
        elif len(matching_skills) == 2:
            skills_text = f"{matching_skills[0]} and {matching_skills[1]}"
        else:
            skills_text = f"{', '.join(matching_skills[:-1])}, and {matching_skills[-1]}"

        return f"Knows {skills_text}, which you want to learn."

    @staticmethod
    def get_recommendations(
        db: Session,
        current_user_id: int,
        limit: int = 10,
        skip: int = 0,
    ) -> list[dict[str, Any]]:
        if limit is not None and limit <= 0:
            return []
        if skip is not None and skip < 0:
            skip = 0

        current_user = db.query(User).filter(User.id == current_user_id).first()
        if not current_user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )
        if not current_user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is inactive.",
            )

        wanted_records = (
            db.query(UserSkill, Skill)
            .join(Skill, UserSkill.skill_id == Skill.id)
            .filter(
                UserSkill.user_id == current_user_id,
                UserSkill.skill_type == "wanted",
                Skill.is_active == True,
            )
            .all()
        )

        wanted_skills_map = {sk.id: sk.name for _, sk in wanted_records}
        total_wanted = len(wanted_skills_map)
        if total_wanted == 0:
            return []

        wanted_skill_ids = set(wanted_skills_map.keys())

        candidate_records = (
            db.query(User, Skill, Profile)
            .join(UserSkill, User.id == UserSkill.user_id)
            .join(Skill, UserSkill.skill_id == Skill.id)
            .outerjoin(Profile, User.id == Profile.user_id)
            .filter(
                User.id != current_user_id,
                User.is_active == True,
                UserSkill.skill_type.in_(["offered", "known"]),
                UserSkill.skill_id.in_(wanted_skill_ids),
                Skill.is_active == True,
            )
            .all()
        )

        candidates = {}
        for user, skill, profile in candidate_records:
            if not user.is_active or getattr(user, "is_blocked", False) or getattr(user, "role", None) == "blocked":
                continue

            if user.id not in candidates:
                candidates[user.id] = {
                    "user": user,
                    "profile": profile,
                    "skills": {},
                }
            candidates[user.id]["skills"][skill.id] = skill.name

        # Initialize feature service for numerical vector generation
        feature_service = FeatureService(vocabulary=SkillVocabulary.from_db(db))
        current_user_wanted_skills = list(wanted_skills_map.values())
        current_user_wanted_vector = feature_service.vectorize_wanted_skills(
            current_user_wanted_skills, as_list=False
        )

        # Retrieve current user's known skills for reciprocal exchange matching
        known_records = (
            db.query(UserSkill, Skill)
            .join(Skill, UserSkill.skill_id == Skill.id)
            .filter(
                UserSkill.user_id == current_user_id,
                UserSkill.skill_type.in_(["offered", "known"]),
                Skill.is_active == True,
            )
            .all()
        )
        current_user_known_skills = [sk.name for _, sk in known_records]

        # Retrieve candidate IDs
        candidate_ids = list(candidates.keys())

        # Retrieve all known/offered skills for candidates to form their full known skill vectors
        all_candidate_known = (
            db.query(UserSkill.user_id, Skill.name)
            .join(Skill, UserSkill.skill_id == Skill.id)
            .filter(
                UserSkill.user_id.in_(candidate_ids),
                UserSkill.skill_type.in_(["offered", "known"]),
                Skill.is_active == True,
            )
            .all()
        )
        candidate_known_map = {}
        for uid, sname in all_candidate_known:
            candidate_known_map.setdefault(uid, []).append(sname)

        # Retrieve all wanted skills for candidates to evaluate teaching reciprocity
        all_candidate_wanted = (
            db.query(UserSkill.user_id, Skill.name)
            .join(Skill, UserSkill.skill_id == Skill.id)
            .filter(
                UserSkill.user_id.in_(candidate_ids),
                UserSkill.skill_type == "wanted",
                Skill.is_active == True,
            )
            .all()
        )
        candidate_wanted_map = {}
        for uid, sname in all_candidate_wanted:
            candidate_wanted_map.setdefault(uid, []).append(sname)

        recommendations = []
        for user_id, entry in candidates.items():
            user = entry["user"]
            profile = entry["profile"]
            matching_skills = sorted(set(entry["skills"].values()))
            match_count = len(matching_skills)
            if match_count == 0:
                continue

            # Candidate skill profiles
            candidate_known = candidate_known_map.get(user.id, matching_skills)
            candidate_wanted = candidate_wanted_map.get(user.id, [])

            # Compute complete reciprocal matching
            recip = RecommendationService.calculate_reciprocal_match(
                user_a_known=current_user_known_skills,
                user_a_wanted=current_user_wanted_skills,
                user_b_known=candidate_known,
                user_b_wanted=candidate_wanted,
                vocabulary=feature_service.vocabulary,
                user_b_name=user.name,
            )

            match_score = RecommendationService.calculate_match_score(match_count, total_wanted)
            reason = RecommendationService.build_recommendation_reason(
                name=user.name,
                matching_skills=matching_skills,
                match_count=match_count,
                total_wanted=total_wanted,
                match_score=match_score,
            )

            effective_bio = profile.bio if (profile and profile.bio is not None) else user.bio
            profile_dict = profile.to_dict() if profile else {
                "id": None,
                "user_id": user.id,
                "bio": effective_bio,
                "profile_photo_url": None,
                "experience_level": None,
                "location": None,
                "learning_goals": None,
                "created_at": None,
                "updated_at": None,
            }

            recommendations.append({
                "id": user.id,
                "user_id": user.id,
                "name": user.name,
                "email": user.email,
                "bio": effective_bio,
                "profile_photo_url": profile.profile_photo_url if profile else None,
                "experience_level": profile.experience_level if profile else None,
                "location": profile.location if profile else None,
                "learning_goals": profile.learning_goals if profile else None,
                "profile": profile_dict,
                "profile_information": profile_dict,
                "matching_skills": matching_skills,
                "matching_skills_count": match_count,
                "total_wanted_skills": total_wanted,
                "match_score": match_score,
                "match_percentage": f"{match_score:.2f}%",
                "cosine_similarity": recip["learning_match"]["score"],
                "cosine_similarity_percentage": recip["learning_match"]["percentage"],
                "teaching_match": recip["teaching_match"],
                "learning_match": recip["learning_match"],
                "reciprocal_match": recip["reciprocal_match"],
                "similarity_score": recip["similarity_score"],
                "recommendation_score": recip["recommendation_score"],
                "final_recommendation_score": recip["recommendation_score"],
                "explanation": recip["explanation"],
                "recommendation_reason": reason,
                "reason": reason,
            })

        recommendations.sort(
            key=lambda r: (-int(r["reciprocal_match"]), -r["match_score"], -r["recommendation_score"], r["id"])
        )

        if limit is not None:
            return recommendations[skip : skip + limit]
        return recommendations[skip:]
