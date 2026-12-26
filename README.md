# Đích 07/01 · Kế hoạch ôn thi ATTT năm 2

Ứng dụng web tĩnh tiếng Việt hỗ trợ ôn thi 12 ngày (27/12/2026 – 07/01/2027), hoạt động hoàn toàn trên trình duyệt — không cần backend, tài khoản, bước build hay khóa API.

## Cấu trúc tệp

- `index.html`: Khung ứng dụng chính, đặt ở gốc nhánh `main`.
- `styles.css`: Hệ thống thiết kế tối giản (Light/Dark mode, responsive từ 360px, hỗ trợ `prefers-reduced-motion` và chế độ Tập trung).
- `data.js`: Toàn bộ dữ liệu gốc (71 hàng lịch trong 12 ngày, 3 mốc thi `E1`, `E2`, `E3`, phân bổ thời lượng, đề thi thử `mock-d` / `mock-x`, checklist và quy tắc xử lý trễ).
- `app.js`: Logic thuần JavaScript (điều hướng bằng `#hash`, đồng hồ theo thời điểm kết thúc thực tế, kiểm tra xung đột giờ, sổ lỗi, thẻ ôn `+1/+3/+7`, mini test tự chấm, XP/cấp và xuất/nhập JSON có kiểm tra hợp lệ).
- `README.md`: Tài liệu sử dụng và hướng dẫn triển khai GitHub Pages.

> Không đưa nội dung phỏng vấn, thông tin sức khỏe hoặc ghi chú cá nhân vào mã nguồn công khai. Mọi dữ liệu cá nhân chỉ lưu cục bộ trong trình duyệt hiện tại (`localStorage`, khóa `onthi-2026-v1`).

## Tính năng chính

1. **Hôm nay (`#/today`)**: Tự mở đúng ngày theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`), đếm ngược tới ca kế tiếp, mục tiêu KPI ngày (có thưởng 15 phút giải trí khi đạt KPI chuẩn; ngày thi cuối `07/01` không tính KPI), tiến độ `D` / `X`, nổi bật duy nhất một việc tiếp theo kèm nút **Bắt đầu 5 phút**, checklist 5 mục mỗi ngày và chế độ **Tập trung** giảm nhiễu.
2. **Lịch 12 ngày (`#/schedule`)**: Nhóm theo 3 tuần gốc, lọc theo `D` / `X` / `R` (giữ mốc thi `E1, E2, E3` khi lọc `D` hoặc `X`), sửa nội dung/giờ kèm cảnh báo chồng khung (không tự chuyển việc), khôi phục lịch gốc và tách riêng thời lượng dự kiến với phút tập trung đo được.
3. **Đồng hồ & Thi thử (`#/timer`)**: Tính theo `phaseEndAt` nên không lệch khi chuyển tab hay tải lại trang. Hỗ trợ nhịp `5p khởi động`, `40/10/40`, `35/5/35`, `25/5`, `Liên tục` và chế độ **một đồng hồ** cho `T15+T16` (Đề D `29/12`) hoặc `T59+T60` (Đề X `04/01`). Đề D chỉ hiện ví dụ sau khi bấm bắt đầu. Không tự đánh dấu **Đã đạt** khi hết giờ.
4. **Sổ lỗi, Thẻ ôn & Mini test (`#/errors`)**: Ghi lỗi kèm lọc theo môn, ngày, dạng và trạng thái. Tạo thẻ ôn `+1 / +3 / +7` ngày trước ngày thi (không cộng thêm giờ vào lịch; nếu không còn mốc sẽ gộp vào phiên chữa). Mini test yêu cầu nhập câu trả lời trước khi mở tiêu chí tự chấm.
5. **Hướng dẫn & Dữ liệu (`#/guide`)**: Bảng phân bổ thời lượng gốc vs thực tế, quy tắc khi bí, hướng dẫn xử lý trễ kèm nhật ký phần bỏ/số phút thiếu, **Xuất JSON**, **Nhập JSON** (kiểm tra cấu trúc, phiên bản, ID và giờ trước khi hỏi xác nhận ghi đè) và **Đặt lại dữ liệu**.

## Chạy thử trên máy

Không cần cài đặt thư viện:

```bash
# Cách 1: mở trực tiếp bằng trình duyệt
# (Mở file index.html)

# Cách 2: chạy HTTP server tĩnh với Node.js (khuyến nghị khi test đường dẫn con)
npx serve .

# Hoặc với Python
python -m http.server 8000
```

Sau đó mở `http://localhost:8000/` (hoặc URL mà lệnh in ra).

## Hướng dẫn triển khai lên GitHub Pages

1. Tạo một repository mới trên GitHub (ví dụ `on-thi-attt`).
2. Đưa 5 tệp (`index.html`, `styles.css`, `data.js`, `app.js`, `README.md`) lên **thư mục gốc của nhánh `main`**:
   ```bash
   git init
   git add index.html styles.css data.js app.js README.md
   git commit -m "Deploy study plan web app"
   git branch -M main
   git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
   git push -u origin main
   ```
   (Hoặc dùng nút **Add file → Upload files** ngay trên giao diện GitHub.)
3. Trên GitHub, mở **Settings → Pages**.
4. Tại mục **Build and deployment**:
   - **Source**: chọn **Deploy from a branch**
   - **Branch**: chọn **`main`**
   - **Folder**: chọn **`/(root)`**
5. Bấm **Save**.
6. Chờ GitHub Actions hoàn tất triển khai, sau đó **tự mở và kiểm tra URL Pages thật** (`https://<ten-tai-khoan>.github.io/<ten-repo>/`) trên cả máy tính và điện thoại:
   - Thử tải lại trang khi đang ở `#/schedule` hoặc `#/timer`.
   - Kiểm tra không có lỗi console, các đường dẫn `./styles.css`, `./data.js`, `./app.js` tải thành công.
   - Đánh dấu thử một nhiệm vụ, tải lại trang để xác nhận lưu `localStorage`, rồi thử **Xuất JSON / Nhập JSON**.

> Lưu ý: Tài liệu này chỉ hướng dẫn cách triển khai — không khẳng định ứng dụng đã được xuất bản khi bạn chưa tự kiểm tra URL GitHub Pages thật.

## Kiểm thử nhanh logic dữ liệu

Nếu có Node.js trên máy, có thể kiểm tra cấu trúc và tổng phút trong `data.js` trực tiếp:

```bash
node -e "const d=require('./data.js'), l=require('./app.js'); const s=l.computeStats(d.SCHEDULE, l.createDefaultState()); console.log(s.plannedD, s.plannedX, s.plannedR, s.plannedDX);"
```

Kết quả mong đợi: `1105 2695 150 3800`.
