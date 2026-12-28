export interface Room {
  id: number;
  name: string;
  description: string;
  image: string;
  difficulty: number;
  duration: number;
  minPlayers: number;
  maxPlayers: number;
  price: number;
}

export interface Session {
  id: number;
  roomId: number;
  startTime: string;
  started: boolean;
  booked: boolean;
  mine: boolean;
}
