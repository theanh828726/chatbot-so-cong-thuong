
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

// --- UI SETUP ---
const root = document.getElementById('root');
root.innerHTML = `
  <div class="chat-container">
    <div class="chat-header">
      <h1>Trợ lý ảo Sở Công Thương Cần Thơ</h1>
    </div>
    <div class="message-list" aria-live="polite"></div>
    <form class="message-form">
      <textarea
        name="message"
        placeholder="Nhập câu hỏi của bạn tại đây..."
        aria-label="Nhập câu hỏi của bạn tại đây"
        required
      ></textarea>
      <button type="submit" aria-label="Gửi câu hỏi">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
          <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"></path>
        </svg>
      </button>
    </form>
  </div>
`;

// --- DOM ELEMENT REFERENCES ---
// Fix: Cast DOM elements to their specific types to resolve property access errors.
const messageList = document.querySelector('.message-list') as HTMLElement;
const messageForm = document.querySelector('.message-form') as HTMLFormElement;
const messageInput = document.querySelector('.message-form textarea') as HTMLTextAreaElement;
const sendButton = document.querySelector('.message-form button') as HTMLButtonElement;

/**
 * Toggles the loading state of the UI
 * @param {boolean} isLoading - Whether the app is in a loading state.
 */
const toggleLoading = (isLoading) => {
  messageInput.disabled = isLoading;
  sendButton.disabled = isLoading;
  if (isLoading) {
    sendButton.setAttribute('aria-busy', 'true');
  } else {
    sendButton.removeAttribute('aria-busy');
  }
};

/**
 * Adds a message to the chat interface.
 * @param {string} text - The text content of the message.
 * @param {'user' | 'bot'} sender - The sender of the message.
 * @returns {HTMLElement} The text element of the newly created message.
 */
const addMessage = (text, sender) => {
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${sender}-message`;

  const textDiv = document.createElement('div');
  textDiv.className = 'text';
  textDiv.innerHTML = text; // Use innerHTML to render markdown later if needed

  messageDiv.appendChild(textDiv);
  messageList.appendChild(messageDiv);

  // Scroll to the latest message
  messageList.scrollTop = messageList.scrollHeight;

  return textDiv;
};

/**
 * Handles the form submission to send a message to the chatbot.
 * @param {Event} e - The form submission event.
 */
const handleSendMessage = async (e) => {
  e.preventDefault();
  const userInput = messageInput.value.trim();
  if (!userInput) return;

  // Add user message to the UI
  addMessage(userInput, 'user');
  messageForm.reset();
  messageInput.style.height = 'auto'; // Reset height after sending

  toggleLoading(true);

  // Add a placeholder for the bot's response with a loading indicator
  const botMessageTextDiv = addMessage('<div class="loading-indicator"></div>', 'bot');

  try {
    // Send message to the secure backend proxy
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: userInput }),
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    // Clear the loading indicator
    botMessageTextDiv.innerHTML = '';

    // Read the streaming response from the backend
    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        botMessageTextDiv.textContent += chunk;
        messageList.scrollTop = messageList.scrollHeight; // Keep scrolling
    }

  } catch (error) {
    console.error('Error sending message:', error);
    botMessageTextDiv.textContent = 'Đã có lỗi xảy ra. Vui lòng thử lại sau.';
  } finally {
    toggleLoading(false);
    messageInput.focus();
  }
};

// --- EVENT LISTENERS ---
messageForm.addEventListener('submit', handleSendMessage);

// Auto-resize textarea
messageInput.addEventListener('input', () => {
  messageInput.style.height = 'auto';
  messageInput.style.height = `${messageInput.scrollHeight}px`;
});


// --- INITIALIZATION ---
addMessage("Xin chào! Tôi là Trợ lý ảo của Sở Công Thương Thành phố Cần Thơ. Tôi có thể giúp gì cho bạn? <br><br><em>Lưu ý: Các câu trả lời chỉ mang tính chất tham khảo. Để có thông tin chính xác và đầy đủ nhất, vui lòng truy cập trang web chính thức hoặc liên hệ trực tiếp với các phòng ban của Sở.</em>", 'bot');
toggleLoading(false);
messageInput.focus();
