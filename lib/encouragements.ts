// Phrases d'accueil du tableau de bord. Un emoji à la fin donne le ton.
export const ENCOURAGEMENTS = [
  'Comment ça va aujourd’hui ? Prêt à tout défoncer ? 💪',
  'Chaque match est une occasion de progresser. À toi de jouer ! 🔥',
  'Les champions se construisent un entraînement à la fois. 🏆',
  'Aujourd’hui, on vise un petit peu mieux qu’hier. 📈',
  'Un carnet bien tenu, c’est un joueur qui progresse. ✍️',
  'Pas besoin d’être parfait, juste d’être régulier. 🎯',
  'Les points se gagnent à l’entraînement, les victoires sur le terrain. 🏸',
  'On calcule, on attaque, on gagne. ♟️',
  'Respire, concentre-toi, et fais le match que tu sais faire. 😤',
  'Chaque défaite t’apprend quelque chose. Note-le ici ! 📝',
  'La régularité bat le talent. Continue ! 🚀',
  'Prêt à faire trembler le terrain ? ⚡',
  'Ton prochain gros match commence par la séance d’aujourd’hui. 🔥',
  'Tu as déjà fait le plus dur : t’y mettre. Allez, on y va ! 💥',
  'Un adversaire plus fort ? Parfait, c’est là qu’on progresse. 😎',
  'Tes points faibles d’aujourd’hui sont tes points forts de demain. 💡',
];

export function timeGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Bonne nuit';
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Salut';
  return 'Bonsoir';
}

// Évite de redonner la même phrase que celle qui vient d'être affichée.
export function pickEncouragement(previous?: number): number {
  if (ENCOURAGEMENTS.length < 2) return 0;
  let index = Math.floor(Math.random() * ENCOURAGEMENTS.length);
  if (index === previous) index = (index + 1) % ENCOURAGEMENTS.length;
  return index;
}
