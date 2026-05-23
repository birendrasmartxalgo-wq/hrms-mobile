export interface ChatParticipant {
  _id: string;
  name: string;
  empId?: string;
  avatar?: string;
}

export interface Conversation {
  _id: string;
  type: 'direct' | 'group';
  name?: string;
  participants: ChatParticipant[];
  lastMessage?: {
    text?: string;
    timestamp?: string;
    sender?: { _id: string; name: string };
  };
  unreadCount: number;
}

export interface ChatMessage {
  _id: string;
  conversation: string;
  sender: string | { _id: string; name: string; avatar?: string };
  text?: string;
  type?: 'text' | 'image' | 'file';
  file?: { fileName?: string; fileUrl?: string; mimeType?: string };
  createdAt: string;
  updatedAt?: string;
  readBy?: any[];
  replyTo?: any;
}
