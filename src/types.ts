export type UserRole = 'user' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  isOnline: boolean;
  role: UserRole;
  lastSeen: any;
  createdAt: any;
}

export interface ChatRoom {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAt: any;
  members: string[]; // UIDs
  isPrivate: boolean;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  text: string;
  fileURL?: string;
  fileName?: string;
  fileType?: string;
  createdAt: any;
  isFlagged: boolean;
  flaggedBy?: string[];
}

export interface Report {
  id: string;
  messageId: string;
  messageText: string;
  roomId: string;
  reporterId: string;
  reporterName: string;
  reason: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt: any;
}

export interface SystemMetrics {
  totalUsers: number;
  onlineUsers: number;
  totalMessages: number;
  activeRooms: number;
}
