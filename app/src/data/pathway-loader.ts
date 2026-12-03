import type { PathwayLevel } from '@/types';

type PathwayImporter = () => Promise<PathwayLevel[]>;

// One dynamic import per module id, so each module's lessons ship as their own chunk.
const registry: Record<string, PathwayImporter> = {
  'personal-development': () => import('./pathways/personal-development').then((m) => m.personalDevelopmentPathway),
  'ai-ml': () => import('./pathways/ai-ml').then((m) => m.aiMlPathway),
  'wealth-building': () => import('./pathways/wealth-building').then((m) => m.wealthBuildingPathway),
  'negotiation': () => import('./pathways/negotiation').then((m) => m.negotiationPathway),
  'bruce-lee': () => import('./pathways/bruce-lee').then((m) => m.bruceLeePathway),
  'blockchain': () => import('./pathways/blockchain').then((m) => m.blockchainPathway),
  'psychology': () => import('./pathways/psychology').then((m) => m.psychologyPathway),
  'python-data': () => import('./pathways/python-data').then((m) => m.pythonDataPathway),
  'life-design': () => import('./pathways/life-design').then((m) => m.lifeDesignPathway),
  'master-synthesis': () => import('./pathways/master-synthesis').then((m) => m.masterSynthesisPathway),
  'brain-neuroscience': () => import('./pathways/brain').then((m) => m.brainPathway),
  'body-longevity': () => import('./pathways/body').then((m) => m.bodyPathway),
  'spirituality-sadhana': () => import('./pathways/spirituality').then((m) => m.spiritualityPathway),
  'shiva-shakti': () => import('./pathways/shiva').then((m) => m.shivaPathway),
  'temple-science': () => import('./pathways/temple').then((m) => m.templePathway),
  'polymath-mastery': () => import('./pathways/polymath').then((m) => m.polymathPathway),
  'finance-investing': () => import('./pathways/finance-investing').then((m) => m.default),
  'astronomy': () => import('./pathways/astronomy').then((m) => m.default),
  'physics-engineering': () => import('./pathways/physics-engineering').then((m) => m.physicsEngineeringPathway),
  'writing-storytelling': () => import('./pathways/writing-storytelling').then((m) => m.default),
  'music-sound': () => import('./pathways/music-sound').then((m) => m.default),
  'strategic-thinking': () => import('./pathways/strategic-thinking').then((m) => m.default),
  'systems-complexity': () => import('./pathways/systems-complexity').then((m) => m.default),
  'history-civilizations': () => import('./pathways/history-civilizations').then((m) => m.default),
  'western-philosophy': () => import('./pathways/western-philosophy').then((m) => m.default),
  'design-thinking': () => import('./pathways/design-thinking').then((m) => m.designThinkingPathway),
  'cybersecurity': () => import('./pathways/cybersecurity').then((m) => m.default),
  'startups-innovation': () => import('./pathways/startups-innovation').then((m) => m.startupsInnovationPathway),
  'relationships-social': () => import('./pathways/relationships-social').then((m) => m.relationshipsSocialPathway),
  'geopolitics': () => import('./pathways/geopolitics').then((m) => m.default),
  'communication-rhetoric': () => import('./pathways/communication-rhetoric').then((m) => m.communicationRhetoricPathway),
  'ayurveda': () => import('./pathways/ayurveda').then((m) => m.ayurvedaPathway),
  'mathematics-patterns': () => import('./pathways/mathematics-patterns').then((m) => m.mathematicsPatternsPathway),
  'emotional-intelligence': () => import('./pathways/emotional-intelligence').then((m) => m.emotionalIntelligencePathway),
  'web-development': () => import('./pathways/web-development').then((m) => m.default),
  'cloud-devops': () => import('./pathways/cloud-devops').then((m) => m.default),
  'sales-mastery': () => import('./pathways/sales-mastery').then((m) => m.salesMasteryPathway),
  'personal-branding': () => import('./pathways/personal-branding').then((m) => m.personalBrandingPathway),
  'entrepreneurship-101': () => import('./pathways/entrepreneurship').then((m) => m.entrepreneurshipPathway),
  'technical-analysis': () => import('./pathways/technical-analysis').then((m) => m.technicalAnalysisPathway),
  'options-trading': () => import('./pathways/options-trading').then((m) => m.default),
  'macro-economics': () => import('./pathways/macro-economics').then((m) => m.default),
  'crypto-trading': () => import('./pathways/crypto-trading').then((m) => m.default),
  'yoga-philosophy': () => import('./pathways/yoga-philosophy').then((m) => m.yogaPhilosophyPathway),
  'mental-models': () => import('./pathways/mental-models').then((m) => m.default),
  'first-principles': () => import('./pathways/first-principles').then((m) => m.default),
  'meta-learning': () => import('./pathways/meta-learning').then((m) => m.default),
  'biology-evolution': () => import('./pathways/biology-evolution').then((m) => m.default),
  'quantum-mechanics': () => import('./pathways/quantum-mechanics').then((m) => m.quantumMechanicsPathway),
  'earth-sciences': () => import('./pathways/earth-sciences').then((m) => m.default),
  'creative-writing': () => import('./pathways/creative-writing').then((m) => m.default),
  'content-creation': () => import('./pathways/content-creation').then((m) => m.default),
  'world-building': () => import('./pathways/world-building').then((m) => m.default),
  'game-theory': () => import('./pathways/game-theory').then((m) => m.gameTheoryPathway),
  'decision-making': () => import('./pathways/decision-making').then((m) => m.default),
  'risk-management': () => import('./pathways/risk-management').then((m) => m.default),
  'ancient-empires': () => import('./pathways/ancient-empires').then((m) => m.ancientEmpiresPathway),
  'modern-history': () => import('./pathways/modern-history').then((m) => m.default),
  'cultural-anthropology': () => import('./pathways/cultural-anthropology').then((m) => m.default),
  'leadership': () => import('./pathways/leadership').then((m) => m.default),
  'problem-solving': () => import('./pathways/problem-solving').then((m) => m.default),
  'productivity-systems': () => import('./pathways/productivity-systems').then((m) => m.default),
  'dating-attraction': () => import('./pathways/dating-attraction').then((m) => m.datingAttractionPathway),
  'networking': () => import('./pathways/networking').then((m) => m.networkingPathway),
  'parenting': () => import('./pathways/parenting').then((m) => m.parentingPathway),
  'social-intelligence': () => import('./pathways/social-intelligence').then((m) => m.socialIntelligencePathway),
  'stoicism': () => import('./pathways/stoicism').then((m) => m.stoicismPathway),
  'eastern-philosophy': () => import('./pathways/eastern-philosophy').then((m) => m.easternPhilosophyPathway),
  'vedic-wisdom': () => import('./pathways/vedic-wisdom').then((m) => m.vedicWisdomPathway),
  'mythology': () => import('./pathways/mythology').then((m) => m.mythologyPathway),
  'bhagavad-gita': () => import('./pathways/bhagavad-gita').then((m) => m.bhagavadGitaPathway),
  'ramayana-mahabharata': () => import('./pathways/ramayana-mahabharata').then((m) => m.ramayanaPathway),
  'upanishads': () => import('./pathways/upanishads').then((m) => m.upanishadsPathway),
  'shiv-sutras': () => import('./pathways/shiv-sutras').then((m) => m.shivSutrasPathway),
  'sanskrit-mantras': () => import('./pathways/sanskrit-mantras').then((m) => m.sanskritMantrasPathway),
  'jyotish-vastu': () => import('./pathways/jyotish-vastu').then((m) => m.jyotishVastuPathway),
};

const cache = new Map<string, Promise<PathwayLevel[]>>();

export function hasPathway(moduleId: string): boolean {
  return Object.hasOwn(registry, moduleId);
}

export function loadPathway(moduleId: string): Promise<PathwayLevel[]> {
  const cached = cache.get(moduleId);
  if (cached) return cached;

  if (!hasPathway(moduleId)) {
    return Promise.reject(new Error(`No pathway registered for module "${moduleId}"`));
  }

  const promise = registry[moduleId]();
  cache.set(moduleId, promise);
  // A failed chunk load must not stick, or retry would replay the same rejection.
  promise.catch(() => {
    if (cache.get(moduleId) === promise) cache.delete(moduleId);
  });
  return promise;
}
