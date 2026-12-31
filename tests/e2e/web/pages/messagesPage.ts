import {expect, Locator, Page} from '@playwright/test'
import {escapeRegExp} from 'lodash'

export class MessagesPage {
  private readonly messagesPageHeader: Locator
  private readonly messagesTable: Locator
  private readonly messagesRow: Locator
  private readonly messagesUsername: Locator
  private readonly messagesTimestamp: Locator
  private readonly newMessageButton: Locator
  private readonly newMessageSearchUsers: Locator
  private readonly newMessageSearchResults: Locator
  private readonly newMessageSearchCreateButton: Locator
  private readonly newMessageStart: Locator
  private readonly messageInput: Locator
  private readonly messageSubmit: Locator
  private readonly conversation: Locator
  private readonly conversationMessage: Locator

  constructor(public readonly page: Page) {
    this.messagesPageHeader = page.getByRole('heading', {name: 'Messages'})
    this.messagesTable = page.getByTestId('messages-table')
    this.messagesRow = page.getByTestId('messages-row')
    this.messagesUsername = page.getByTestId('messages-username')
    this.messagesTimestamp = page.getByTestId('messages-timestamp')
    this.newMessageButton = page.getByRole('button', {name: 'New message'})
    this.newMessageSearchUsers = page.getByRole('textbox', {name: 'Search users...'})
    this.newMessageSearchResults = page.getByTestId('search-results')
    this.newMessageSearchCreateButton = page.getByTestId('new-message-create')
    this.newMessageStart = page.getByText('No messages yet.', {exact: true})
    this.messageInput = page.locator('.tiptap')
    this.messageSubmit = page.getByTestId('conversation-message-submit')
    this.conversation = page.getByTestId('conversation')
    this.conversationMessage = page.getByTestId('conversation-message')
  }

  async verifyMessagesPage() {
    await expect(this.messagesPageHeader).toBeVisible()
  }

  async createNewMessage(username: string[]) {
    await expect(this.newMessageButton).toBeVisible()
    await this.newMessageButton.click()
    await expect(this.newMessageSearchUsers).toBeVisible()
    for (const name of username) {
      await this.newMessageSearchUsers.fill(name)
      // The results arrive after the search's round trip, so wait for the member's own row instead
      // of reading the list once after a fixed second.
      await this.newMessageSearchResults
        .getByTestId('search-results-username')
        .filter({hasText: new RegExp(`^${escapeRegExp(name)}$`, 'i')})
        .first()
        .click()
    }

    await expect(this.newMessageSearchCreateButton).toBeVisible()
    await this.newMessageSearchCreateButton.click()
  }

  // One member picked from "New message", never written to: the picker hands over to the
  // first-message window of a profile, whose send control is `send-message-submit`.
  async sendFirstMessage(message: string) {
    await expect(this.messageInput).toBeVisible()
    await this.messageInput.fill(message)
    await this.page.getByTestId('send-message-submit').click()
  }

  async sendMessage(message: string) {
    await expect(this.messageInput).toBeVisible()
    await this.messageInput.fill(message)
    await expect(this.messageSubmit).toBeVisible()
    await this.messageSubmit.click()
    await this.verifyMessage(message)
  }

  async findMessageConversation(displayName: string) {
    await expect(this.messagesTable).toBeVisible()
    // The rows arrive after the table, so wait for the sender's own row. A row shows first names only.
    const firstName = displayName.split(' ')[0]
    const conversation = this.messagesRow
      .getByTestId('messages-username')
      .filter({hasText: new RegExp(`^${escapeRegExp(firstName)}$`, 'i')})
      .first()
    await expect(conversation, `No conversation found with ${displayName}`).toBeVisible()
    await conversation.click()
  }

  /**
   * Waits for the message to show in the open conversation, and fails the test if it never does.
   * Sending is a round trip to the API (moderation, notifications), so the bubble can take a few
   * seconds to appear; a single check after a fixed sleep missed it.
   */
  async verifyMessage(messageContent: string) {
    await expect(this.conversation).toBeVisible()
    await expect
      .poll(
        async () =>
          (await this.conversationMessage.allTextContents()).map((text) => text.toLowerCase()),
        {message: `Message "${messageContent}" never appeared in the conversation`},
      )
      .toContain(messageContent.toLowerCase())
    return true
  }
}
