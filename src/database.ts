import sqlite3 from "sqlite3";
import { Contact, DatabaseRow } from "./types";

export class DatabaseService {
  private db: sqlite3.Database;
  private initialized: Promise<void>;

  constructor(dbPath: string = ":memory:") {
    this.db = new sqlite3.Database(dbPath);
    this.initialized = this.initializeDatabase();
  }

  private initializeDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      const createTableQuery = `
        CREATE TABLE IF NOT EXISTS Contact (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          phoneNumber TEXT,
          email TEXT,
          linkedId INTEGER,
          linkPrecedence TEXT CHECK(linkPrecedence IN ('primary', 'secondary')) NOT NULL,
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          deletedAt DATETIME,
          FOREIGN KEY (linkedId) REFERENCES Contact (id)
        )
      `;

      this.db.run(createTableQuery, (err) => {
        if (err) {
          console.error("Error creating Contact table:", err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  private async ensureInitialized(): Promise<void> {
    await this.initialized;
  }

  public async findContactsByEmailOrPhone(
    email?: string,
    phoneNumber?: string,
  ): Promise<Contact[]> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      let query = "SELECT * FROM Contact WHERE deletedAt IS NULL AND (";
      const params: string[] = [];

      if (email) {
        query += "email = ?";
        params.push(email);
      }

      if (phoneNumber) {
        if (email) query += " OR ";
        query += "phoneNumber = ?";
        params.push(phoneNumber);
      }

      query += ")";

      this.db.all(query, params, (err, rows: DatabaseRow[]) => {
        if (err) {
          reject(err);
          return;
        }

        const contacts = rows.map(this.mapRowToContact);
        resolve(contacts);
      });
    });
  }

  public async findAllLinkedContacts(contactIds: number[]): Promise<Contact[]> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      if (contactIds.length === 0) {
        resolve([]);
        return;
      }

      const placeholders = contactIds.map(() => "?").join(",");
      const query = `
        SELECT * FROM Contact
        WHERE deletedAt IS NULL
        AND (id IN (${placeholders}) OR linkedId IN (${placeholders}))
        ORDER BY createdAt ASC
      `;

      const params = [...contactIds, ...contactIds];

      this.db.all(query, params, (err, rows: DatabaseRow[]) => {
        if (err) {
          reject(err);
          return;
        }

        const contacts = rows.map(this.mapRowToContact);
        resolve(contacts);
      });
    });
  }

  public async createContact(
    email: string | null,
    phoneNumber: string | null,
    linkedId: number | null = null,
    linkPrecedence: "primary" | "secondary" = "primary",
  ): Promise<Contact> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const query = `
        INSERT INTO Contact (email, phoneNumber, linkedId, linkPrecedence, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `;

      const db = this.db;
      db.run(
        query,
        [email, phoneNumber, linkedId, linkPrecedence],
        function (this: sqlite3.RunResult, err: any) {
          if (err) {
            reject(err);
            return;
          }

          const insertId = this.lastID;

          // Fetch the created contact
          const selectQuery = "SELECT * FROM Contact WHERE id = ?";
          db.get(selectQuery, [insertId], (err: any, row: DatabaseRow) => {
            if (err) {
              reject(err);
              return;
            }

            const contact = mapRowToContact(row);
            resolve(contact);
          });
        },
      );
    });
  }

  public async updateContactToSecondary(
    contactId: number,
    linkedId: number,
  ): Promise<void> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const query = `
        UPDATE Contact
        SET linkedId = ?, linkPrecedence = 'secondary', updatedAt = CURRENT_TIMESTAMP
        WHERE id = ?
      `;

      this.db.run(query, [linkedId, contactId], (err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve();
      });
    });
  }

  public async findPrimaryContact(contactId: number): Promise<Contact | null> {
    await this.ensureInitialized();
    return new Promise((resolve, reject) => {
      const query = `
        WITH RECURSIVE contact_hierarchy AS (
          SELECT id, linkedId, linkPrecedence, email, phoneNumber, createdAt, updatedAt, deletedAt
          FROM Contact
          WHERE id = ? AND deletedAt IS NULL

          UNION ALL

          SELECT c.id, c.linkedId, c.linkPrecedence, c.email, c.phoneNumber, c.createdAt, c.updatedAt, c.deletedAt
          FROM Contact c
          INNER JOIN contact_hierarchy ch ON c.id = ch.linkedId
          WHERE c.deletedAt IS NULL
        )
        SELECT * FROM contact_hierarchy
        WHERE linkPrecedence = 'primary'
        LIMIT 1
      `;

      this.db.get(query, [contactId], (err, row: DatabaseRow) => {
        if (err) {
          reject(err);
          return;
        }

        if (!row) {
          resolve(null);
          return;
        }

        const contact = this.mapRowToContact(row);
        resolve(contact);
      });
    });
  }

  private mapRowToContact(row: DatabaseRow): Contact {
    return {
      id: row.id,
      phoneNumber: row.phoneNumber,
      email: row.email,
      linkedId: row.linkedId,
      linkPrecedence: row.linkPrecedence,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
      deletedAt: row.deletedAt ? new Date(row.deletedAt) : null,
    };
  }

  public close(): void {
    this.db.close((err) => {
      if (err) {
        console.error("Error closing database:", err);
      }
    });
  }
}

function mapRowToContact(row: DatabaseRow): Contact {
  return {
    id: row.id,
    phoneNumber: row.phoneNumber,
    email: row.email,
    linkedId: row.linkedId,
    linkPrecedence: row.linkPrecedence,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
    deletedAt: row.deletedAt ? new Date(row.deletedAt) : null,
  };
}
