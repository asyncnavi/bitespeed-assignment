import { Contact, IdentifyRequest, ContactResponse } from "./types";
import { DatabaseService } from "./database";

export class IdentityService {
  private db: DatabaseService;

  constructor(db: DatabaseService) {
    this.db = db;
  }

  public async identify(request: IdentifyRequest): Promise<ContactResponse> {
    const { email, phoneNumber } = request;

    if (!email && !phoneNumber) {
      throw new Error("At least one of email or phoneNumber must be provided");
    }

    const existingContacts = await this.db.findContactsByEmailOrPhone(
      email,
      phoneNumber,
    );

    if (existingContacts.length === 0) {
      const newContact = await this.db.createContact(
        email || null,
        phoneNumber || null,
        null,
        "primary",
      );
      return this.buildResponse([newContact]);
    }

    const allContactIds = this.getAllContactIds(existingContacts);
    const allRelatedContacts =
      await this.db.findAllLinkedContacts(allContactIds);

    const shouldCreateSecondary = this.shouldCreateSecondaryContact(
      request,
      allRelatedContacts,
    );

    if (shouldCreateSecondary) {
      const primaryContact = this.findPrimaryContact(allRelatedContacts);
      const newSecondaryContact = await this.db.createContact(
        email || null,
        phoneNumber || null,
        primaryContact.id,
        "secondary",
      );
      allRelatedContacts.push(newSecondaryContact);
    }

    await this.handlePrimaryContactLinking(request, allRelatedContacts);

    const finalContactIds = this.getAllContactIds(allRelatedContacts);
    const finalContacts = await this.db.findAllLinkedContacts(finalContactIds);

    return this.buildResponse(finalContacts);
  }

  private getAllContactIds(contacts: Contact[]): number[] {
    const ids = new Set<number>();

    contacts.forEach((contact) => {
      ids.add(contact.id);
      if (contact.linkedId) {
        ids.add(contact.linkedId);
      }
    });

    return Array.from(ids);
  }

  private findPrimaryContact(contacts: Contact[]): Contact {
    const primaryContacts = contacts.filter(
      (c) => c.linkPrecedence === "primary",
    );

    if (primaryContacts.length === 0) {
      throw new Error("No primary contact found");
    }

    return primaryContacts.reduce((oldest, current) =>
      current.createdAt < oldest.createdAt ? current : oldest,
    );
  }

  private shouldCreateSecondaryContact(
    request: IdentifyRequest,
    existingContacts: Contact[],
  ): boolean {
    const { email, phoneNumber } = request;

    const exactMatch = existingContacts.some(
      (contact) =>
        contact.email === (email || null) &&
        contact.phoneNumber === (phoneNumber || null),
    );

    if (exactMatch) {
      return false;
    }

    const hasNewEmail = Boolean(
      email && !existingContacts.some((contact) => contact.email === email),
    );
    const hasNewPhone = Boolean(
      phoneNumber &&
        !existingContacts.some(
          (contact) => contact.phoneNumber === phoneNumber,
        ),
    );

    return hasNewEmail || hasNewPhone;
  }

  private async handlePrimaryContactLinking(
    request: IdentifyRequest,
    contacts: Contact[],
  ): Promise<void> {
    const { email, phoneNumber } = request;

    const primaryContacts = contacts.filter(
      (c) => c.linkPrecedence === "primary",
    );

    if (primaryContacts.length <= 1) {
      return;
    }

    const matchingContacts = contacts.filter((contact) => {
      const emailMatches = email && contact.email === email;
      const phoneMatches = phoneNumber && contact.phoneNumber === phoneNumber;
      return emailMatches || phoneMatches;
    });

    if (matchingContacts.length < 2) {
      return;
    }

    const oldestContact = primaryContacts.reduce((oldest, current) =>
      current.createdAt < oldest.createdAt ? current : oldest,
    );

    for (const contact of primaryContacts) {
      if (contact.id !== oldestContact.id) {
        await this.db.updateContactToSecondary(contact.id, oldestContact.id);
        contact.linkedId = oldestContact.id;
        contact.linkPrecedence = "secondary";
      }
    }
  }

  private buildResponse(contacts: Contact[]): ContactResponse {
    if (contacts.length === 0) {
      throw new Error("No contacts provided for response building");
    }

    const primaryContact = this.findPrimaryContact(contacts);

    const secondaryContacts = contacts.filter(
      (c) =>
        c.linkPrecedence === "secondary" &&
        (c.linkedId === primaryContact.id || c.id !== primaryContact.id),
    );

    const emailSet = new Set<string>();
    const phoneSet = new Set<string>();

    if (primaryContact.email) {
      emailSet.add(primaryContact.email);
    }
    if (primaryContact.phoneNumber) {
      phoneSet.add(primaryContact.phoneNumber);
    }

    secondaryContacts.forEach((contact) => {
      if (contact.email && !emailSet.has(contact.email)) {
        emailSet.add(contact.email);
      }
      if (contact.phoneNumber && !phoneSet.has(contact.phoneNumber)) {
        phoneSet.add(contact.phoneNumber);
      }
    });

    return {
      contact: {
        primaryContatctId: primaryContact.id,
        emails: Array.from(emailSet),
        phoneNumbers: Array.from(phoneSet),
        secondaryContactIds: secondaryContacts
          .map((c) => c.id)
          .sort((a, b) => a - b),
      },
    };
  }
}
