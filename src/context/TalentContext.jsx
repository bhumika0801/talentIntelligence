import React, { createContext, useState, useContext, useEffect } from 'react';
import { recentActivity, dummyMetrics, skillDistribution } from '../data/dummyData';

const TalentContext = createContext();

export const useTalent = () => useContext(TalentContext);

export const TalentProvider = ({ children }) => {
  const [jobDescription, setJobDescription] = useState("");
  const [uploadedCandidates, setUploadedCandidates] = useState([]);
  
  // Initialize state from LocalStorage or dummyData
  const [candidates, setCandidates] = useState(() => {
    const stored = localStorage.getItem('talent_candidates');
    return stored ? JSON.parse(stored) : recentActivity;
  });

  const [metrics, setMetrics] = useState(() => {
    const stored = localStorage.getItem('talent_metrics');
    return stored ? JSON.parse(stored) : dummyMetrics;
  });

  const [distribution, setDistribution] = useState(() => {
    const stored = localStorage.getItem('talent_distribution');
    return stored ? JSON.parse(stored) : skillDistribution;
  });

  const [evaluations, setEvaluations] = useState(() => {
    const stored = localStorage.getItem('talent_evaluations');
    return stored ? JSON.parse(stored) : {};
  });

  const addBatchResults = (newCandidates) => {
    const formattedNew = newCandidates.map(c => {
      const name = c.candidate_name ?? c.name ?? "Unknown Candidate";
      const experience = c.experience_years ?? c.experience ?? 0;
      const skills = c.skills_found ?? c.allSkills ?? [];
      const missingSkills = c.skills_missing ?? c.missingSkills ?? [];
      const matchScore = c.overall_match_score ?? c.matchScore ?? null;
      
      return {
        id: c.id,
        name,
        experience,
        email: c.email ?? "Not provided",
        education: c.education ?? "Not provided",
        skills,
        allSkills: skills,
        missingSkills,
        matchScore,
        overall_match_score: matchScore,
        topSkills: skills.slice(0, 3),
        recommendation: c.recommendation ?? "",
        status: c.status ?? "Processed",
        fileName: c.fileName ?? null,
      };
    });

    setCandidates(prev => {
      const updated = [...formattedNew, ...prev];
      localStorage.setItem('talent_candidates', JSON.stringify(updated));

      // Update metrics
      setMetrics(prevMetrics => {
        const totalResumes = prevMetrics.totalResumes + formattedNew.length;
        const processedToday = prevMetrics.processedToday + formattedNew.length;
        
        const allWithScore = updated
          .map(cand => cand.matchScore)
          .filter(score => score !== null && score !== undefined);
        const avgMatchScore = allWithScore.length > 0
          ? Math.round(allWithScore.reduce((sum, s) => sum + s, 0) / allWithScore.length)
          : prevMetrics.avgMatchScore;

        const newSkillsCount = formattedNew.reduce((sum, cand) => sum + cand.skills.length, 0);
        const skillsMapped = prevMetrics.skillsMapped + newSkillsCount;

        const updatedMetrics = {
          totalResumes,
          avgMatchScore,
          skillsMapped,
          processedToday
        };
        localStorage.setItem('talent_metrics', JSON.stringify(updatedMetrics));
        return updatedMetrics;
      });

      // Update distribution
      setDistribution(prevDist => {
        const updatedDist = prevDist.map(d => {
          const countInNew = formattedNew.filter(cand => {
            const score = cand.matchScore;
            if (score === null || score === undefined) return false;
            if (d.range === "90-100%") return score >= 90 && score <= 100;
            if (d.range === "75-89%") return score >= 75 && score <= 89;
            if (d.range === "60-74%") return score >= 60 && score <= 74;
            if (d.range === "40-59%") return score >= 40 && score <= 59;
            if (d.range === "0-39%") return score >= 0 && score <= 39;
            return false;
          }).length;
          return {
            ...d,
            count: d.count + countInNew
          };
        });
        localStorage.setItem('talent_distribution', JSON.stringify(updatedDist));
        return updatedDist;
      });

      return updated;
    });
  };

  const getRangeForScore = (score) => {
    if (score >= 90 && score <= 100) return "90-100%";
    if (score >= 75 && score <= 89) return "75-89%";
    if (score >= 60 && score <= 74) return "60-74%";
    if (score >= 40 && score <= 59) return "40-59%";
    return "0-39%";
  };

  const saveEvaluation = (candidateId, evaluation) => {
    setEvaluations(prev => {
      const updated = {
        ...prev,
        [candidateId]: evaluation
      };
      localStorage.setItem('talent_evaluations', JSON.stringify(updated));
      return updated;
    });

    setCandidates(prevCandidates => {
      const oldCandidate = prevCandidates.find(c => c.id.toString() === candidateId.toString());
      const oldScore = oldCandidate ? oldCandidate.matchScore : null;
      const newScore = evaluation.score;

      const updatedCandidates = prevCandidates.map(c => {
        if (c.id.toString() === candidateId.toString()) {
          return {
            ...c,
            matchScore: newScore,
            overall_match_score: newScore,
            skills: evaluation.verified_skills,
            allSkills: evaluation.verified_skills,
            missingSkills: evaluation.missing_skills
          };
        }
        return c;
      });
      localStorage.setItem('talent_candidates', JSON.stringify(updatedCandidates));

      // Recalculate metrics based on updatedCandidates
      setMetrics(prevMetrics => {
        const allWithScore = updatedCandidates
          .map(cand => cand.matchScore)
          .filter(score => score !== null && score !== undefined);
        const avgMatchScore = allWithScore.length > 0
          ? Math.round(allWithScore.reduce((sum, s) => sum + s, 0) / allWithScore.length)
          : prevMetrics.avgMatchScore;

        const updatedMetrics = {
          ...prevMetrics,
          avgMatchScore
        };
        localStorage.setItem('talent_metrics', JSON.stringify(updatedMetrics));
        return updatedMetrics;
      });

      // Update distribution for score change
      if (oldScore !== newScore) {
        setDistribution(prevDist => {
          const oldRange = oldScore !== null ? getRangeForScore(oldScore) : null;
          const newRange = newScore !== null ? getRangeForScore(newScore) : null;

          const updatedDist = prevDist.map(d => {
            let count = d.count;
            if (oldRange && d.range === oldRange) count = Math.max(0, count - 1);
            if (newRange && d.range === newRange) count = count + 1;
            return { ...d, count };
          });
          localStorage.setItem('talent_distribution', JSON.stringify(updatedDist));
          return updatedDist;
        });
      }

      return updatedCandidates;
    });
  };

  const clearAllData = () => {
    setJobDescription("");
    setUploadedCandidates([]);
    setCandidates(recentActivity);
    setMetrics(dummyMetrics);
    setDistribution(skillDistribution);
    setEvaluations({});
    localStorage.removeItem('talent_candidates');
    localStorage.removeItem('talent_metrics');
    localStorage.removeItem('talent_distribution');
    localStorage.removeItem('talent_evaluations');
  };

  return (
    <TalentContext.Provider value={{
      jobDescription,
      setJobDescription,
      uploadedCandidates,
      setUploadedCandidates,
      candidates,
      setCandidates,
      metrics,
      distribution,
      addBatchResults,
      evaluations,
      saveEvaluation,
      clearAllData
    }}>
      {children}
    </TalentContext.Provider>
  );
};

