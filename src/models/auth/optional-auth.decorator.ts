import { SetMetadata } from '@nestjs/common';

// Khác @Public(): route này VẪN thử xác thực nếu có token, để
// @CurrentUser() trả về đúng user khi khách đã đăng nhập — nhưng không bắt
// buộc phải có token, không 401 khi khách chưa đăng nhập (xem các bài viết
// public không cần đăng nhập, ví dụ GET /posts/:id).
export const IS_OPTIONAL_AUTH_KEY = 'isOptionalAuth';
export const OptionalAuth = () => SetMetadata(IS_OPTIONAL_AUTH_KEY, true);
