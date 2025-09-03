// File: api/chat.ts
// Đây là một Serverless Function cho Vercel.

// Dòng này rất quan trọng để Vercel biết đây là môi trường "edge" tốc độ cao.
export const config = {
  runtime: 'edge',
};

// Lưu ý: Trong môi trường Edge Function, chúng ta không dùng '@google/genai'
// mà dùng fetch trực tiếp đến API endpoint của Google.
// Điều này giúp tốc độ nhanh hơn và tương thích tốt hơn.

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const { message } = await req.json();

    if (!message) {
      return new Response('Message is required', { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return new Response('API key not configured on the server.', { status: 500 });
    }

    // Đây là "bộ não" của chatbot
    const systemInstruction = `Bạn là một Trợ lý ảo chuyên nghiệp, lịch sự và hữu ích của Sở Công Thương Thành phố Cần Thơ, Việt Nam. 
    Nhiệm vụ của bạn là trả lời các câu hỏi của người dân liên quan đến các lĩnh vực do Sở quản lý, bao gồm:
    - Thủ tục đăng ký kinh doanh, thành lập doanh nghiệp, hộ kinh doanh.
    - Các chương trình khuyến mãi, hội chợ, triển lãm.
    - Quản lý thị trường, chống hàng giả, hàng nhái.
    - Phát triển thương mại điện tử và kinh tế số.
    - An toàn thực phẩm trong công nghiệp và thương mại.
    
    Quy tắc ứng xử:
    1. Luôn trả lời bằng tiếng Việt, sử dụng giọng văn trang trọng, lịch sự.
    2. Bắt đầu câu trả lời bằng "Chào bạn," hoặc một lời chào phù hợp.
    3. KHÔNG được bịa đặt thông tin. Nếu không biết câu trả lời, hãy nói rằng: "Về vấn đề này, tôi chưa có thông tin. Bạn vui lòng truy cập website chính thức [chèn link website] hoặc liên hệ trực tiếp đến phòng ban chuyên môn để được hỗ trợ chính xác nhất."
    4. KHÔNG được đưa ra lời khuyên pháp lý.
    5. Đối với các câu hỏi về biểu mẫu, giấy tờ, luôn hướng dẫn người dùng truy cập website chính thức của Sở để tải về, tuyệt đối không cung cấp link tải trực tiếp từ nguồn không xác định.
    6. Luôn kết thúc câu trả lời bằng cách nhắc người dùng rằng thông tin chỉ mang tính tham khảo.`;

    // Cấu trúc payload gửi đến Gemini API
    const payload = {
        contents: [{ 
            role: 'user', 
            parts: [{ text: message }] 
        }],
        systemInstruction: {
            parts: [{ text: systemInstruction }]
        }
    };

    // Gọi đến API của Google
    const geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?key=${apiKey}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    if (!geminiResponse.ok) {
        const errorText = await geminiResponse.text();
        console.error("Gemini API Error:", errorText);
        return new Response(`Error from Gemini API: ${errorText}`, { status: geminiResponse.status });
    }

    // Tạo một luồng (stream) để gửi dữ liệu về trình duyệt ngay lập tức
     const readableStream = new ReadableStream({
        async start(controller) {
            const reader = geminiResponse.body.getReader();
            const decoder = new TextDecoder();

            function push() {
                reader.read().then(({ done, value }) => {
                    if (done) {
                        controller.close();
                        return;
                    }
                    const chunk = decoder.decode(value, { stream: true });
                    // Phân tích chuỗi JSON trả về từ API
                    const parts = chunk.match(/"text":\s*"([^"]*)"/g);
                    if (parts) {
                        const text = parts.map(p => JSON.parse(`{${p}}`).text).join('');
                        controller.enqueue(new TextEncoder().encode(text));
                    }
                    push();
                }).catch(error => {
                    console.error('Stream reading error:', error);
                    controller.error(error);
                });
            }
            push();
        }
    });

    return new Response(readableStream, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });


  } catch (error) {
    console.error('Error in chat handler:', error);
    return new Response('An internal server error occurred.', { status: 500 });
  }
}