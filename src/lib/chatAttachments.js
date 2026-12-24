const MAX_CHAT_ATTACHMENT_BYTES = 4 * 1024 * 1024;
const ALLOWED_CHAT_ATTACHMENT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp'
]);

export function readChatAttachment(file) {
  if (!file) return Promise.reject(new Error('Choose an image or PDF receipt first.'));
  if (!ALLOWED_CHAT_ATTACHMENT_TYPES.has(file.type)) {
    return Promise.reject(new Error('Attach a JPG, PNG, WebP image, or PDF receipt.'));
  }
  if (file.size > MAX_CHAT_ATTACHMENT_BYTES) {
    return Promise.reject(new Error('Chat attachments must be 4 MB or smaller.'));
  }
  if (file.type === 'application/pdf' && file.size > 512 * 1024) {
    return Promise.reject(new Error('PDF receipts must be 512 KB or smaller.'));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('The selected attachment could not be read.'));
        return;
      }
      if (file.type === 'application/pdf') {
        resolve({
          name: file.name,
          mimeType: file.type,
          dataUrl: reader.result,
          size: file.size
        });
        return;
      }

      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('The selected image could not be prepared for chat.'));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        resolve({
          name: file.name,
          mimeType: 'image/jpeg',
          dataUrl,
          size: Math.round((dataUrl.length * 3) / 4)
        });
      };
      image.onerror = () => reject(new Error('The selected image could not be prepared for chat.'));
      image.src = reader.result;
    };
    reader.onerror = () => reject(new Error('The selected attachment could not be read.'));
    reader.readAsDataURL(file);
  });
}
