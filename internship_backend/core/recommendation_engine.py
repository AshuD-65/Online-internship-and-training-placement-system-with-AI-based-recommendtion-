
from decimal import Decimal
from django.utils import timezone
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from core.models import (
    Applicants,
    Internships,
    ApplicantSkills,
    InternshipSkills,
    Recommendations,
)


def generate_recommendations(applicant_id, limit=10):
    """
    Rank published internships using candidate skills,
    internship text, and required-skill overlap.
    """

    applicant = Applicants.objects.get(applicant_id=applicant_id)

    candidate_skills = set(
        ApplicantSkills.objects.filter(applicant=applicant)
        .values_list("skill__skill_name", flat=True)
    )

    internships = list(
        Internships.objects.filter(status="published")
    )

    # Exclude internships whose minimum CGPA requirement exceeds
    # the candidate's CGPA.  Internships with no min_cgpa are always included.
    candidate_cgpa = applicant.cgpa
    if candidate_cgpa is not None:
        internships = [
            i for i in internships
            if i.min_cgpa is None or i.min_cgpa <= candidate_cgpa
        ]
    else:
        # Candidate has no CGPA on record — only show opportunities
        # that have no CGPA requirement.
        internships = [i for i in internships if i.min_cgpa is None]

    if not internships:
        return []

    # Build one text profile for the candidate.
    candidate_text = " ".join(sorted(candidate_skills))

    # Include internship titles, descriptions, requirements,
    # and required skills in each internship profile.
    internship_texts = []

    for internship in internships:
        required_skills = set(
            InternshipSkills.objects.filter(internship=internship)
            .values_list("skill__skill_name", flat=True)
        )

        internship.required_skills_for_matching = required_skills

        text = " ".join(
            str(value or "")
            for value in [
                internship.title,
                internship.description,
                internship.requirements,
                " ".join(sorted(required_skills)),
            ]
        )

        internship_texts.append(text)

    # TF-IDF compares the candidate's skill profile with each
    # internship's text profile.
    documents = [candidate_text] + internship_texts
    vectorizer = TfidfVectorizer(stop_words="english")
    matrix = vectorizer.fit_transform(documents)

    text_scores = cosine_similarity(
        matrix[0:1],
        matrix[1:]
    )[0]

    results = []

    for internship, text_score in zip(internships, text_scores):
        required_skills = internship.required_skills_for_matching

        if required_skills:
            matched = candidate_skills & required_skills
            skill_score = len(matched) / len(required_skills)
        else:
            matched = set()
            skill_score = 0.0

        # Combine text similarity and explicit skill overlap.
        final_score = (0.7 * float(text_score)) + (0.3 * skill_score)

        results.append({
            "internship": internship,
            "score": round(final_score, 4),
            "matched_skills": sorted(matched),
        })

    results.sort(key=lambda item: item["score"], reverse=True)

    # Save the highest-ranked recommendations in the existing table.
    saved_results = []

    for item in results[:limit]:
        recommendation, _ = Recommendations.objects.update_or_create(
            applicant=applicant,
            internship=item["internship"],
            defaults={
                "similarity_score": Decimal(str(item["score"])),
                "generated_at": timezone.now(),
            },
        )

        saved_results.append({
            "recommendation_id": recommendation.recommendation_id,
            "internship_id": item["internship"].internship_id,
            "title": item["internship"].title,
            "description": item["internship"].description,
            "location": item["internship"].location,
            "internship_type": item["internship"].internship_type,
            "application_deadline": str(item["internship"].application_deadline) if item["internship"].application_deadline else None,
            "start_date": str(item["internship"].start_date) if item["internship"].start_date else None,
            "end_date": str(item["internship"].end_date) if item["internship"].end_date else None,
            "available_positions": item["internship"].available_positions,
            "organization_name": item["internship"].organization.organization_name if item["internship"].organization else None,
            "organization": {
                "organization_name": item["internship"].organization.organization_name if item["internship"].organization else None,
                "email": item["internship"].organization.email if item["internship"].organization else None,
                "phone": item["internship"].organization.phone if item["internship"].organization else None,
                "address": item["internship"].organization.address if item["internship"].organization else None,
                "website": item["internship"].organization.website if item["internship"].organization else None,
                "description": item["internship"].organization.description if item["internship"].organization else None,
            } if item["internship"].organization else None,
            "requirements": item["internship"].requirements,
            "accepts_non_academic": bool(item["internship"].accepts_non_academic),
            "requires_recommendation_letter": bool(item["internship"].requires_recommendation_letter),
            "requires_cv": bool(item["internship"].requires_cv),
            "min_cgpa": str(item["internship"].min_cgpa) if item["internship"].min_cgpa is not None else None,
            "similarity_score": item["score"],
            "matched_skills": item["matched_skills"],
        })

    return saved_results
