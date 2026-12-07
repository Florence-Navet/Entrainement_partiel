// model : décrit la forme d'un challenge (aucune logique ici)

export interface Challenge {
  id: number;
  goalId: number;
  title: string;
  difficulty: string;
  points: number;
}
