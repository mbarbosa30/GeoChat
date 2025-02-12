import { messages, type Message, type InsertMessage } from "@shared/schema";
import { db } from "./db";
import { and, not, or, like, sql } from "drizzle-orm";

export interface IStorage {
  getMessages(): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
}

export class DatabaseStorage implements IStorage {
  async getMessages(): Promise<Message[]> {
    // First, get a list of messages that appear more than once
    const duplicateMessages = db
      .select({ content: messages.content })
      .from(messages)
      .where(sql`length(${messages.content}) > 10`)
      .groupBy(messages.content)
      .having(sql`count(*) > 1`);

    return await db
      .select()
      .from(messages)
      .where(
        and(
          // Existing filters for specific messages
          not(like(messages.content, 'Street art in Miami is incredible%')),
          not(like(messages.content, 'Beautiful sunrise over the lake%')),
          not(like(messages.content, 'Amazing view from Empire State Building%')),
          // For duplicate messages, only keep the one with minimum id
          sql`NOT (${messages.content} IN (SELECT content FROM (${duplicateMessages}) as dupes) 
               AND ${messages.id} > (
                 SELECT MIN(id) 
                 FROM ${messages} m2 
                 WHERE m2.content = ${messages.content}
               ))`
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