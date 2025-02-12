import { messages, type Message, type InsertMessage } from "@shared/schema";
import { db } from "./db";
import { and, not, or, like } from "drizzle-orm";

export interface IStorage {
  getMessages(): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
}

export class DatabaseStorage implements IStorage {
  async getMessages(): Promise<Message[]> {
    return await db
      .select()
      .from(messages)
      .where(
        and(
          not(like(messages.content, 'Street art in Miami is incredible%')),
          not(like(messages.content, 'Beautiful sunrise over the lake%')),
          not(like(messages.content, 'Amazing view from Empire State Building%'))
        )
      );
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const [message] = await db
      .insert(messages)
      .values(insertMessage)
      .returning();
    return message;
  }
}

export const storage = new DatabaseStorage();