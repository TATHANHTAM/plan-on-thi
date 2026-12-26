(function (globalScope) {
  'use strict';

  const STORAGE_KEY = 'onthi-2026-v1';
  const SCHEMA_VERSION = 1;
  const TIMEZONE = 'Asia/Ho_Chi_Minh';
  const PLAN_START = '2026-12-27';
  const PLAN_END = '2027-01-07';

  const EXAM_DATES = {
    D: '2026-12-31',
    X: '2027-01-07'
  };

  const FIRST_ACTION = {
    title: 'Bắt đầu ngay ngày 27/12/2026',
    time: '07:30',
    taskId: 'T01',
    description:
      '07:30 mở giấy trắng, vẽ năm nút cây trong T01. Chưa cần mở trình soạn code. Sau 5 phút thử đọc thứ tự duyệt rồi mới xem ví dụ. Mục tiêu đầu tiên là tự giải thích được vì sao hàm quay lại nút cha.'
  };

  const ALLOCATION = {
    rows: [
      {
        type: 'D',
        label: 'D · CTDL&GT',
        durationLabel: '18 giờ 25 phút',
        minutes: 1105,
        reason:
          'Ưu tiên số 1 đến 30/12 vì thi trước. Ba nhóm sinh hoán vị, queue, stack ở mức tự làm cơ bản. Cây và đồ thị bắt đầu từ 0.'
      },
      {
        type: 'X',
        label: 'X · XSTK',
        durationLabel: '44 giờ 55 phút',
        minutes: 2695,
        reason:
          'Khởi động từ ngày đầu, chiếm toàn bộ giờ học sau thi D. Mất nền toán, cần luyện trình bày tự luận và dùng Casio để kiểm tra.'
      },
      {
        type: 'R',
        label: 'R · Dự phòng',
        durationLabel: '2 giờ 30 phút',
        minutes: 150,
        reason:
          'Mỗi tuần lịch có một buổi 50 phút. Không cộng vào tiến độ bắt buộc.'
      },
      {
        type: 'TOTAL',
        label: 'Tổng D + X',
        durationLabel: '63 giờ 20 phút',
        minutes: 3800,
        reason:
          'Tính theo độ dài khung, gồm nghỉ ngắn trong phiên, không tính giờ thi, dự phòng hay khoảng trống giữa phiên.'
      }
    ],
    note:
      'Mục tiêu chung A/B+. Không dùng tín chỉ hay điểm thành phần theo lựa chọn của người học. Chưa đủ dữ liệu dự báo điểm. Không thể bảo đảm học sâu toàn bộ XSTK trong quỹ giờ này. Các chương X là gợi ý ban đầu vì chưa có bản slide và đề cũ. Ngày đầu đối chiếu ngay với tài liệu thật. Thay chủ đề ngoài chương trình bằng chương còn thiếu cùng độ dài. Ưu tiên dạng nhiều điểm, có thể tự làm sau một ví dụ, rồi đến dạng cần nhiều kiến thức nền. Đề cũ không giới hạn phạm vi thi.'
  };

  const RHYTHM_RULES = [
    'Ngủ 22:30–06:30. Đêm 06/01 dự kiến 21:30–05:30, dịch cả hai mốc sớm hơn nếu cần đi xa. Ăn nghỉ 11:00–13:00 và 18:00–19:30. Các khoảng trống để nghỉ. Không lấp kín ngày ôn nhẹ 30/12 và 06/01.',
    'Phiên 90 phút có thể chia 40 học + 10 nghỉ + 40 học. Phiên 75 phút dùng 35 + 5 + 35. Khi khó bắt đầu, làm 5 phút rồi chọn tiếp tục hoặc chuyển sang nhịp 25/5. Khi đang giải tốt có thể tắt chuông đến cuối khung. Thi thử chạy liên tục.',
    'Khi bí, tự thử ví dụ nhỏ trong 15 phút, ghi điều đã biết. Nếu vẫn có tiến triển cứ tiếp tục. Sau 30 phút không tiến triển chỉ xem một gợi ý. Nếu đã xem code hoặc đáp án, đóng mẫu và làm lại từ trắng trước khi ghi tự làm được.',
    'Các bài D là bài tự soạn để ghép với danh sách giới hạn của giảng viên, không phải mã CodePTIT chính thức. Dùng C++ theo thói quen hiện tại. Ưu tiên bài tương ứng trong danh sách giới hạn rồi mới lấy bài bổ sung.',
    'PPL NCKH ngày 06/01 được coi là đã xử lý theo dấu tích trên lịch. Nếu còn phải đến trường, bỏ các phiên trùng giờ. Không lên lịch học Python.'
  ];

  const WEEKS = [
    {
      id: 'week-1',
      title: 'Tuần bắt đầu trong kế hoạch từ 27/12/2026',
      dates: ['2026-12-27']
    },
    {
      id: 'week-2',
      title: 'Tuần bắt đầu trong kế hoạch từ 28/12/2026',
      dates: [
        '2026-12-28',
        '2026-12-29',
        '2026-12-30',
        '2026-12-31',
        '2027-01-01',
        '2027-01-02',
        '2027-01-03'
      ]
    },
    {
      id: 'week-3',
      title: 'Tuần bắt đầu trong kế hoạch từ 04/01/2027',
      dates: ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']
    }
  ];

  const DAYS_META = {
    '2026-12-27': {
      date: '2026-12-27',
      weekId: 'week-1',
      weekdayLabel: 'Chủ nhật',
      shortDate: '27/12',
      dayType: 'normal',
      dayTypeLabel: 'Ngày học chuẩn',
      title: 'Khởi động cây, đồ thị & đối chiếu đề XSTK',
      minIds: ['T01', 'T05', 'T07'],
      isLightDay: false,
      hasKpi: true,
      allowsAdvanced: true
    },
    '2026-12-28': {
      date: '2026-12-28',
      weekId: 'week-2',
      weekdayLabel: 'Thứ hai',
      shortDate: '28/12',
      dayType: 'normal',
      dayTypeLabel: 'Ngày học chuẩn',
      title: 'BST, BFS khoảng cách, hoán vị, stack/queue & Bayes',
      minIds: ['T08', 'T12', 'T14'],
      isLightDay: false,
      hasKpi: true,
      allowsAdvanced: true
    },
    '2026-12-29': {
      date: '2026-12-29',
      weekId: 'week-2',
      weekdayLabel: 'Thứ ba',
      shortDate: '29/12',
      dayType: 'mock',
      dayTypeLabel: 'Ngày thi thử D',
      title: 'Thi thử CTDL&GT (120p), chữa lỗi & ôn Bayes',
      minIds: ['T15', 'T16', 'T17', 'T19', 'T21'],
      isLightDay: false,
      hasKpi: true,
      allowsAdvanced: true
    },
    '2026-12-30': {
      date: '2026-12-30',
      weekId: 'week-2',
      weekdayLabel: 'Thứ tư',
      shortDate: '30/12',
      dayType: 'light',
      dayTypeLabel: 'Ngày ôn nhẹ',
      title: 'Ôn nhẹ trước thi CTDL&GT — giữ sức, không làm đề mới',
      minIds: ['T22'],
      isLightDay: true,
      hasKpi: true,
      allowsAdvanced: false
    },
    '2026-12-31': {
      date: '2026-12-31',
      weekId: 'week-2',
      weekdayLabel: 'Thứ năm',
      shortDate: '31/12',
      dayType: 'exam_d',
      dayTypeLabel: 'Ngày thi D',
      title: 'Thi CTDL&GT (09:30) & chuyển sang XSTK buổi chiều',
      minIds: ['T33', 'T35'],
      isLightDay: false,
      hasKpi: true,
      allowsAdvanced: true
    },
    '2027-01-01': {
      date: '2027-01-01',
      weekId: 'week-2',
      weekdayLabel: 'Thứ sáu',
      shortDate: '01/01',
      dayType: 'normal',
      dayTypeLabel: 'Ngày học chuẩn',
      title: 'Biến liên tục, phân phối chuẩn Z & ôn Bayes',
      minIds: ['T36', 'T42'],
      isLightDay: false,
      hasKpi: true,
      allowsAdvanced: true
    },
    '2027-01-02': {
      date: '2027-01-02',
      weekId: 'week-2',
      weekdayLabel: 'Thứ bảy',
      shortDate: '02/01',
      dayType: 'normal',
      dayTypeLabel: 'Ngày học chuẩn',
      title: 'Thống kê mẫu, đồng thời 2×2 & khoảng tin cậy',
      minIds: ['T43', 'T49'],
      isLightDay: false,
      hasKpi: true,
      allowsAdvanced: true
    },
    '2027-01-03': {
      date: '2027-01-03',
      weekId: 'week-2',
      weekdayLabel: 'Chủ nhật',
      shortDate: '03/01',
      dayType: 'normal',
      dayTypeLabel: 'Ngày học chuẩn',
      title: 'Kiểm định giả thuyết, lấp chương thiếu & trộn dạng',
      minIds: ['T50', 'T56'],
      isLightDay: false,
      hasKpi: true,
      allowsAdvanced: true
    },
    '2027-01-04': {
      date: '2027-01-04',
      weekId: 'week-3',
      weekdayLabel: 'Thứ hai',
      shortDate: '04/01',
      dayType: 'mock',
      dayTypeLabel: 'Ngày thi thử X',
      title: 'Thi thử XSTK tự luận (120p) & chữa lỗi mất điểm',
      minIds: ['T59', 'T60', 'T61', 'T63'],
      isLightDay: false,
      hasKpi: true,
      allowsAdvanced: true
    },
    '2027-01-05': {
      date: '2027-01-05',
      weekId: 'week-3',
      weekdayLabel: 'Thứ ba',
      shortDate: '05/01',
      dayType: 'normal',
      dayTypeLabel: 'Ngày học chuẩn',
      title: 'Chữa lại đề thử, Casio & tổng hợp tờ công thức',
      minIds: ['T64', 'T70'],
      isLightDay: false,
      hasKpi: true,
      allowsAdvanced: true
    },
    '2027-01-06': {
      date: '2027-01-06',
      weekId: 'week-3',
      weekdayLabel: 'Thứ tư',
      shortDate: '06/01',
      dayType: 'light',
      dayTypeLabel: 'Ngày ôn nhẹ',
      title: 'Ôn nhẹ trước thi XSTK — rà Casio & nghỉ sớm',
      minIds: ['T71'],
      isLightDay: true,
      hasKpi: true,
      allowsAdvanced: false
    },
    '2027-01-07': {
      date: '2027-01-07',
      weekId: 'week-3',
      weekdayLabel: 'Thứ năm',
      shortDate: '07/01',
      dayType: 'exam_final',
      dayTypeLabel: 'Ngày thi cuối',
      title: 'Python cho ATTT (07:30) · Nghỉ · XSTK tự luận (13:00)',
      minIds: [],
      isLightDay: false,
      hasKpi: false,
      allowsAdvanced: false
    }
  };

  const SCHEDULE = [
    // Tuần bắt đầu trong kế hoạch từ 27/12/2026
    {
      id: 'T01',
      date: '2026-12-27',
      start: '07:30',
      end: '09:00',
      timeLabel: '07:30-09:00',
      type: 'D',
      task: 'Vẽ cây 1→(2,3), 2→(4,5). Đóng slide, ghi ba thứ tự duyệt',
      target: 'Đúng preorder 12453, inorder 42513, postorder 45231',
      weekId: 'week-1',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T02',
      date: '2026-12-27',
      start: '09:20',
      end: '10:50',
      timeLabel: '09:20-10:50',
      type: 'D',
      task: 'Code C++ duyệt cây bằng mảng con trái/phải, lần theo ngăn xếp lời gọi',
      target: 'Tự chạy đúng cây mẫu, cây một nút và cây lệch',
      weekId: 'week-1',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T03',
      date: '2026-12-27',
      start: '13:00',
      end: '14:15',
      timeLabel: '13:00-14:15',
      type: 'D',
      task: 'Vẽ đồ thị vô hướng cạnh 12,13,24 và đỉnh 5 cô lập. Lập danh sách kề rồi mô phỏng BFS từ 1',
      target: 'Ghi từng trạng thái queue, thứ tự 1234 khi xét đỉnh tăng dần',
      weekId: 'week-1',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T04',
      date: '2026-12-27',
      start: '14:35',
      end: '15:50',
      timeLabel: '14:35-15:50',
      type: 'D',
      task: 'Viết BFS và DFS từ file trắng, đánh dấu khi đưa vào queue với BFS',
      target: 'Đếm đúng 2 thành phần liên thông, thử thêm cạnh 23',
      weekId: 'week-1',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T05',
      date: '2026-12-27',
      start: '16:10',
      end: '17:00',
      timeLabel: '16:10-17:00',
      type: 'X',
      task: 'Chọn hai đề cũ, giữ kín một đề để thi thử. Đối chiếu đề còn lại với mục lục slide, ghi từng dạng và số điểm nếu có',
      target: 'Có bảng dạng bài và danh sách chương chưa xuất hiện',
      weekId: 'week-1',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T06',
      date: '2026-12-27',
      start: '17:10',
      end: '18:00',
      timeLabel: '17:10-18:00',
      type: 'X',
      task: 'Vẽ cây chọn 2 trong 4 người, phân biệt có và không xét thứ tự. Thử nCr trên Casio',
      target: 'Giải thích được vì sao có 12 cách có thứ tự và 6 cách không xét thứ tự',
      weekId: 'week-1',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T07',
      date: '2026-12-27',
      start: '19:30',
      end: '20:00',
      timeLabel: '19:30-20:00',
      type: 'D',
      task: 'Che code, vẽ lại một cây và một lượt BFS',
      target: 'Nói đúng lúc thăm gốc và lúc đánh dấu đỉnh',
      weekId: 'week-1',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },

    // Tuần bắt đầu trong kế hoạch từ 28/12/2026
    {
      id: 'T08',
      date: '2026-12-28',
      start: '07:30',
      end: '09:00',
      timeLabel: '07:30-09:00',
      type: 'D',
      task: 'Ôn cây sau 1 ngày. Tự viết chèn BST với khóa phân biệt và duyệt inorder',
      target: 'Dãy 5,3,7,2 in 2,3,5,7. Tính thêm số lá',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T09',
      date: '2026-12-28',
      start: '09:20',
      end: '10:50',
      timeLabel: '09:20-10:50',
      type: 'D',
      task: 'Ôn đồ thị sau 1 ngày. Tự viết BFS khoảng cách trên đồ thị không trọng số',
      target: 'Với ví dụ hôm qua, khoảng cách từ 1 là 0,1,1,2,-1',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T10',
      date: '2026-12-28',
      start: '13:00',
      end: '14:15',
      timeLabel: '13:00-14:15',
      type: 'D',
      task: 'Sinh hoán vị từ dãy đã sắp xếp bằng next_permutation rồi tự mô phỏng bước kế',
      target: 'In đủ 6 hoán vị của 123 và 3 hoán vị phân biệt của 112',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T11',
      date: '2026-12-28',
      start: '14:35',
      end: '15:50',
      timeLabel: '14:35-15:50',
      type: 'D',
      task: 'Dùng stack kiểm tra ngoặc và queue mô phỏng hàng đợi. Chọn bài tương ứng trong danh sách giới hạn',
      target: 'Hai chương trình chạy được, thử ngoặc sai thứ tự và pop khi rỗng',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T12',
      date: '2026-12-28',
      start: '16:10',
      end: '17:00',
      timeLabel: '16:10-17:00',
      type: 'X',
      task: 'Vẽ không gian mẫu hai xúc xắc, tô biến cố tổng bằng 7. Ôn phép cộng và biến cố đối',
      target: 'Tự giải 3 câu, giải thích 6/36 và tránh đếm trùng',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T13',
      date: '2026-12-28',
      start: '17:10',
      end: '18:00',
      timeLabel: '17:10-18:00',
      type: 'X',
      task: 'Dùng bảng 2×2 học xác suất có điều kiện, xác suất toàn phần và Bayes',
      target: 'Tự làm 2 bài, chỉ ra mẫu số và kiểm tra kết quả trong [0,1]',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T14',
      date: '2026-12-28',
      start: '19:30',
      end: '20:00',
      timeLabel: '19:30-20:00',
      type: 'D',
      task: 'Tự kiểm tra bằng giấy cách sinh hoán vị, kiểm tra ngoặc, duyệt cây và BFS',
      target: 'Ghi 4 ý chính, chọn 1 lỗi cần tránh khi thi thử',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },
    {
      id: 'T15',
      date: '2026-12-29',
      start: '07:30',
      end: '08:30',
      timeLabel: '07:30-08:30',
      type: 'D',
      task: 'Thi thử Code::Blocks phần đầu, 4 bài theo đề mô phỏng bên dưới. Đọc cả đề rồi chọn thứ tự',
      target: 'Ghi giờ bắt đầu từng câu, lưu từng file',
      weekId: 'week-2',
      mockPairId: 'mock-d',
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T16',
      date: '2026-12-29',
      start: '08:30',
      end: '09:30',
      timeLabel: '08:30-09:30',
      type: 'D',
      task: 'Tiếp tục cùng đề không nghỉ trong giờ thi, chạy test biên và chốt bài',
      target: 'Ghi số câu chạy đúng trên bộ test tự tạo, mục tiêu 3/4',
      weekId: 'week-2',
      mockPairId: 'mock-d',
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T17',
      date: '2026-12-29',
      start: '13:00',
      end: '14:15',
      timeLabel: '13:00-14:15',
      type: 'D',
      task: 'Chấm lại bằng ví dụ và phản ví dụ. Phân loại lỗi hiểu đề, thuật toán, cú pháp, biên',
      target: 'Mỗi câu sai có input gây lỗi, kết quả đúng và nguyên nhân',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T18',
      date: '2026-12-29',
      start: '14:35',
      end: '15:50',
      timeLabel: '14:35-15:50',
      type: 'D',
      task: 'Viết lại câu yếu nhất từ file trắng, thay dữ liệu kiểm thử',
      target: 'Qua 3 test mới và giải thích được độ phức tạp',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T19',
      date: '2026-12-29',
      start: '16:10',
      end: '17:00',
      timeLabel: '16:10-17:00',
      type: 'X',
      task: 'Ôn Bayes sau 1 ngày rồi lập bảng phân phối rời rạc, tính E(X), Var(X)',
      target: 'Giải 1 bài Bayes và 1 bài bảng, kiểm tra tổng xác suất bằng 1',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T20',
      date: '2026-12-29',
      start: '17:10',
      end: '18:00',
      timeLabel: '17:10-18:00',
      type: 'R',
      task: 'Dự phòng tuần. Bù đúng một lỗi cây hoặc đồ thị chưa sửa xong',
      target: 'Nếu đúng tiến độ thì nghỉ',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T21',
      date: '2026-12-29',
      start: '19:30',
      end: '20:00',
      timeLabel: '19:30-20:00',
      type: 'D',
      task: 'Che lời giải, nhắc lại bốn chiến lược trong đề thử',
      target: 'Ghi 1 dòng mỗi câu và tự nêu 2 test biên',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },
    {
      id: 'T22',
      date: '2026-12-30',
      start: '08:00',
      end: '08:40',
      timeLabel: '08:00-08:40',
      type: 'D',
      task: 'Ôn nhẹ sau 3 ngày. Vẽ cây, đồ thị và đọc lại sổ lỗi',
      target: 'Nhớ 3 thứ tự duyệt và phân biệt stack với queue',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T23',
      date: '2026-12-30',
      start: '09:30',
      end: '10:00',
      timeLabel: '09:30-10:00',
      type: 'D',
      task: 'Đọc lại mẫu nhập xuất C++, kiểm tra bằng tay hoán vị và dấu ngoặc',
      target: 'Nhắc được 3 lỗi từng mắc, không làm đề mới',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T24',
      date: '2026-12-30',
      start: '14:00',
      end: '14:30',
      timeLabel: '14:00-14:30',
      type: 'X',
      task: 'Lật thẻ tổ hợp, Bayes, kỳ vọng. Tự nói ý nghĩa từng ký hiệu',
      target: 'Nhớ 3/4 thẻ, đánh dấu thẻ quên',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },
    {
      id: 'T28',
      date: '2026-12-30',
      start: '19:30',
      end: '19:45',
      timeLabel: '19:30-19:45',
      type: 'D',
      task: 'Xem checklist phòng máy, chuẩn bị giấy tờ và đường đi',
      target: 'Chốt giờ xuất phát rồi nghỉ',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'E1',
      date: '2026-12-31',
      start: '09:30',
      end: null,
      timeLabel: '09:30',
      type: 'Thi',
      task: 'CTDL&GT tại phòng máy, Code::Blocks, không tài liệu',
      target: 'Giờ kết thúc chưa rõ. Chỉ học chiều khi đã nghỉ đủ',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T33',
      date: '2026-12-31',
      start: '16:10',
      end: '17:00',
      timeLabel: '16:10-17:00',
      type: 'X',
      task: 'Sau thi và ăn nghỉ, vẽ lại bảng biến rời rạc rồi làm bài kỳ vọng',
      target: 'Tự giải một bài trọn vẹn có công thức và kết luận',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T34',
      date: '2026-12-31',
      start: '17:10',
      end: '18:00',
      timeLabel: '17:10-18:00',
      type: 'X',
      task: 'Nhận dạng Bernoulli, nhị thức và Poisson qua ví dụ đếm số lần thành công hoặc số sự kiện',
      target: 'Phân biệt điều kiện áp dụng, làm 2 bài từ slide',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T35',
      date: '2026-12-31',
      start: '19:30',
      end: '20:00',
      timeLabel: '19:30-20:00',
      type: 'X',
      task: 'Tự kiểm tra 3 tình huống chọn phân phối, ôn xác suất có điều kiện',
      target: 'Đúng ít nhất 2/3 và giải thích lựa chọn',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },
    {
      id: 'T36',
      date: '2027-01-01',
      start: '07:30',
      end: '09:00',
      timeLabel: '07:30-09:00',
      type: 'X',
      task: 'Ôn biến rời rạc. Vẽ mật độ đều, tính diện tích và học nguyên hàm hằng số, x, x²',
      target: 'Tìm hệ số chuẩn hóa của f(x)=kx trên [0,1], k=2',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T37',
      date: '2027-01-01',
      start: '09:20',
      end: '10:50',
      timeLabel: '09:20-10:50',
      type: 'X',
      task: 'Tính xác suất theo khoảng, kỳ vọng liên tục bằng tích phân. Kiểm tra bằng Casio',
      target: 'Với mật độ trên, P(X≤0,5)=0,25 và E(X)=2/3',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T38',
      date: '2027-01-01',
      start: '13:00',
      end: '14:15',
      timeLabel: '13:00-14:15',
      type: 'X',
      task: 'Chuẩn hóa phân phối chuẩn bằng Z, vẽ vùng cần tính trước khi bấm máy',
      target: 'Làm 3 câu trái, phải, giữa và kiểm tra đối xứng',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T39',
      date: '2027-01-01',
      start: '14:35',
      end: '15:50',
      timeLabel: '14:35-15:50',
      type: 'X',
      task: 'Trộn nhị thức, Poisson, chuẩn. Che tên chương khi làm',
      target: 'Chọn đúng mô hình ít nhất 3/4 câu và giải trọn 2 câu',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T40',
      date: '2027-01-01',
      start: '16:10',
      end: '17:00',
      timeLabel: '16:10-17:00',
      type: 'X',
      task: 'Ôn Bayes sau khoảng 3–4 ngày. Làm 2 bài từ đề cũ đã mở',
      target: 'Viết đủ sự kiện, công thức, thay số, kết luận',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T41',
      date: '2027-01-01',
      start: '17:10',
      end: '18:00',
      timeLabel: '17:10-18:00',
      type: 'X',
      task: 'Đối chiếu lời giải và làm lại câu sai với số liệu khác',
      target: 'Có 2 lỗi được sửa hoặc 2 cách tự kiểm tra',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T42',
      date: '2027-01-01',
      start: '19:30',
      end: '20:00',
      timeLabel: '19:30-20:00',
      type: 'X',
      task: 'Mini test phân biệt mật độ, xác suất tại điểm và xác suất theo khoảng',
      target: 'Trả lời 3 câu không mở vở, giải thích vì sao mật độ có thể lớn hơn 1',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },
    {
      id: 'T43',
      date: '2027-01-02',
      start: '07:30',
      end: '09:00',
      timeLabel: '07:30-09:00',
      type: 'X',
      task: 'Ôn chuẩn và tích phân sau 1 ngày. Tính trung bình mẫu và phương sai mẫu hiệu chỉnh',
      target: 'Với 2,4,6 tính được trung bình 4 và phương sai hiệu chỉnh 4',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T44',
      date: '2027-01-02',
      start: '09:20',
      end: '10:50',
      timeLabel: '09:20-10:50',
      type: 'X',
      task: 'Lập bảng phân phối đồng thời 2×2, tính biên và kiểm tra độc lập',
      target: 'Hoàn thành 1 bảng, kiểm tra tổng từng biên bằng 1',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T45',
      date: '2027-01-02',
      start: '13:00',
      end: '14:15',
      timeLabel: '13:00-14:15',
      type: 'X',
      task: 'Vẽ khoảng tin cậy cho trung bình khi biết độ lệch chuẩn tổng thể. Tách ước lượng và sai số',
      target: 'Giải 2 bài, chỉ ra ý nghĩa n và mức tin cậy',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T46',
      date: '2027-01-02',
      start: '14:35',
      end: '15:50',
      timeLabel: '14:35-15:50',
      type: 'X',
      task: 'So sánh trường hợp chưa biết phương sai với ước lượng tỷ lệ theo điều kiện trong slide',
      target: 'Lập bảng chọn công thức và làm 1 bài mỗi dạng',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T47',
      date: '2027-01-02',
      start: '16:10',
      end: '17:00',
      timeLabel: '16:10-17:00',
      type: 'X',
      task: 'Làm 2 câu tự luận trộn xác suất và thống kê từ đề đã mở',
      target: 'Mỗi câu có điều kiện, công thức, thay số và đáp số',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T48',
      date: '2027-01-02',
      start: '17:10',
      end: '18:00',
      timeLabel: '17:10-18:00',
      type: 'R',
      task: 'Dự phòng tuần. Bù phần toán nền gây sai nhiều nhất',
      target: 'Nghỉ nếu không có lỗi tồn',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T49',
      date: '2027-01-02',
      start: '19:30',
      end: '20:00',
      timeLabel: '19:30-20:00',
      type: 'X',
      task: 'Mini test chọn z hay t theo 3 tình huống trong slide',
      target: 'Giải thích đúng ít nhất 2 lựa chọn',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },
    {
      id: 'T50',
      date: '2027-01-03',
      start: '07:30',
      end: '09:00',
      timeLabel: '07:30-09:00',
      type: 'X',
      task: 'Ôn ước lượng sau 1 ngày. Viết giả thuyết H0, H1, phân biệt một và hai phía',
      target: 'Viết đúng cặp giả thuyết cho 3 tình huống',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T51',
      date: '2027-01-03',
      start: '09:20',
      end: '10:50',
      timeLabel: '09:20-10:50',
      type: 'X',
      task: 'Giải kiểm định trung bình theo mẫu trong giáo trình, vẽ miền bác bỏ',
      target: 'Hoàn thành 2 bài có mức ý nghĩa và kết luận theo đề',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T52',
      date: '2027-01-03',
      start: '13:00',
      end: '14:15',
      timeLabel: '13:00-14:15',
      type: 'X',
      task: 'Giải kiểm định tỷ lệ, kiểm tra điều kiện xấp xỉ. So với ước lượng tỷ lệ',
      target: 'Làm 1 bài mỗi dạng và phân biệt câu hỏi',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T53',
      date: '2027-01-03',
      start: '14:35',
      end: '15:50',
      timeLabel: '14:35-15:50',
      type: 'X',
      task: 'Rà lại mục lục. Học chương còn thiếu quan trọng nhất, ưu tiên dạng xuất hiện ở đề đã mở',
      target: 'Giải 1 ví dụ và 1 bài độc lập, ghi rõ phần còn bỏ ngỏ',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T54',
      date: '2027-01-03',
      start: '16:10',
      end: '17:00',
      timeLabel: '16:10-17:00',
      type: 'X',
      task: 'Ôn tổ hợp sau 7 ngày và phân phối sau 3 ngày. Trộn 4 câu không ghi tên dạng',
      target: 'Chọn đúng ít nhất 3 công thức',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T55',
      date: '2027-01-03',
      start: '17:10',
      end: '18:00',
      timeLabel: '17:10-18:00',
      type: 'X',
      task: 'Sửa bài trộn, tự viết cây quyết định từ dữ kiện đến phương pháp',
      target: 'Có 1 trang nhận dạng và 2 bài làm lại đúng',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T56',
      date: '2027-01-03',
      start: '19:30',
      end: '20:00',
      timeLabel: '19:30-20:00',
      type: 'X',
      task: 'Mini test miệng phân biệt ước lượng, kiểm định, xác suất có điều kiện',
      target: 'Nêu 1 dấu hiệu và 1 lỗi hay gặp mỗi dạng',
      weekId: 'week-2',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },

    // Tuần bắt đầu trong kế hoạch từ 04/01/2027
    {
      id: 'T57',
      date: '2027-01-04',
      start: '07:30',
      end: '09:00',
      timeLabel: '07:30-09:00',
      type: 'X',
      task: 'Ôn kiểm định sau 1 ngày, Bayes sau 7 ngày. Làm lại 2 lỗi cũ',
      target: 'Tự trình bày được 2 lời giải',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T58',
      date: '2027-01-04',
      start: '09:20',
      end: '10:50',
      timeLabel: '09:20-10:50',
      type: 'X',
      task: 'Kiểm tra chương chưa phủ, ưu tiên hồi quy và tương quan nếu có trong slide',
      target: 'Tính và giải thích một ví dụ hoặc hoàn thành 1 dạng thay thế',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T59',
      date: '2027-01-04',
      start: '13:00',
      end: '14:00',
      timeLabel: '13:00-14:00',
      type: 'X',
      task: 'Thi thử tự luận bằng đề cũ giữ kín, chỉ dùng giấy và Casio',
      target: 'Ghi thời gian mỗi câu, trình bày cả bước trung gian',
      weekId: 'week-3',
      mockPairId: 'mock-x',
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T60',
      date: '2027-01-04',
      start: '14:00',
      end: '15:00',
      timeLabel: '14:00-15:00',
      type: 'X',
      task: 'Tiếp tục thi thử liên tục, dành 10 phút cuối rà kết luận và đơn vị',
      target: 'Chốt bài đúng giờ, khoanh câu chưa chắc',
      weekId: 'week-3',
      mockPairId: 'mock-x',
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T61',
      date: '2027-01-04',
      start: '16:10',
      end: '17:00',
      timeLabel: '16:10-17:00',
      type: 'X',
      task: 'Chấm theo đáp án nếu có, nếu thiếu thì đối chiếu giáo trình và đánh dấu chưa xác minh',
      target: 'Ghi số câu tự làm đúng, chọn 3 lỗi mất điểm lớn nhất',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T62',
      date: '2027-01-04',
      start: '17:10',
      end: '18:00',
      timeLabel: '17:10-18:00',
      type: 'X',
      task: 'Viết lại câu mất điểm nhiều nhất, kiểm tra số bằng máy',
      target: 'Có lời giải sạch và một cách kiểm tra',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T63',
      date: '2027-01-04',
      start: '19:30',
      end: '20:00',
      timeLabel: '19:30-20:00',
      type: 'X',
      task: 'Nhớ lại ba lỗi và cách ngăn lặp lại',
      target: 'Tạo 3 thẻ hỏi đáp để ôn ngày mai',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },
    {
      id: 'T64',
      date: '2027-01-05',
      start: '07:30',
      end: '09:00',
      timeLabel: '07:30-09:00',
      type: 'X',
      task: 'Làm lại hai câu sai của đề thử sau 1 ngày, không nhìn đáp án',
      target: 'Tự giải đúng cả hai hoặc ghi bước còn vướng',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T65',
      date: '2027-01-05',
      start: '09:20',
      end: '10:50',
      timeLabel: '09:20-10:50',
      type: 'X',
      task: 'Ôn khoảng tin cậy sau 3 ngày. Luyện 2 câu chọn công thức dễ nhầm',
      target: 'Nêu điều kiện và chọn đúng cả hai',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T66',
      date: '2027-01-05',
      start: '13:00',
      end: '14:15',
      timeLabel: '13:00-14:15',
      type: 'X',
      task: 'Làm 3 câu tự luận ngắn từ chương yếu nhất, giới hạn 20 phút mỗi câu',
      target: 'Hoàn thành ít nhất 2 câu đủ các bước',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T67',
      date: '2027-01-05',
      start: '14:35',
      end: '15:50',
      timeLabel: '14:35-15:50',
      type: 'X',
      task: 'Chữa 3 câu và kiểm tra lại cách nhập Casio bằng một ví dụ tính tay',
      target: 'Sửa được lỗi nhập máy và lỗi lập luận nếu có',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T68',
      date: '2027-01-05',
      start: '16:10',
      end: '17:00',
      timeLabel: '16:10-17:00',
      type: 'X',
      task: 'Tự dựng lại tờ công thức từ trí nhớ rồi so slide, chỉ dùng để ôn ở nhà',
      target: 'Có một trang công thức kèm điều kiện áp dụng',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T69',
      date: '2027-01-05',
      start: '17:10',
      end: '18:00',
      timeLabel: '17:10-18:00',
      type: 'R',
      task: 'Dự phòng tuần. Khép lại một dạng còn vướng, không mở chương mới',
      target: 'Nếu không cần bù thì nghỉ sớm',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T70',
      date: '2027-01-05',
      start: '19:30',
      end: '20:00',
      timeLabel: '19:30-20:00',
      type: 'X',
      task: 'Mini test nhận dạng 5 câu, chỉ nêu phương pháp và bước đầu',
      target: 'Đúng 4/5, đánh dấu tối đa 3 thẻ yếu',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },
    {
      id: 'T71',
      date: '2027-01-06',
      start: '08:00',
      end: '08:40',
      timeLabel: '08:00-08:40',
      type: 'X',
      task: 'Ôn nhẹ 3 thẻ yếu và xem lại 2 bài từng sửa',
      target: 'Nhắc đúng bước đầu của mỗi bài',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: true
    },
    {
      id: 'T72',
      date: '2027-01-06',
      start: '09:30',
      end: '10:00',
      timeLabel: '09:30-10:00',
      type: 'X',
      task: 'Tự kể lại cách trình bày một bài kiểm định và một bài xác suất',
      target: 'Đủ giả thuyết hoặc biến cố, công thức và kết luận',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: true,
      isReviewSlot: true
    },
    {
      id: 'T73',
      date: '2027-01-06',
      start: '14:00',
      end: '14:30',
      timeLabel: '14:00-14:30',
      type: 'X',
      task: 'Kiểm tra Casio, xem lại thao tác thống kê trên bộ số quen thuộc',
      target: 'Đọc đúng trung bình và phân biệt hai loại độ lệch chuẩn',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'T77',
      date: '2027-01-06',
      start: '19:30',
      end: '19:45',
      timeLabel: '19:30-19:45',
      type: 'X',
      task: 'Nhìn lại một trang công thức rồi cất tài liệu, chuẩn bị đồ thi',
      target: 'Đặt báo thức cho ca sáng và nghỉ sớm',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'E2',
      date: '2027-01-07',
      start: '07:30',
      end: null,
      timeLabel: '07:30',
      type: 'Thi',
      task: 'Python cho ATTT, chỉ để giữ lịch',
      target: 'Không giao nhiệm vụ ôn Python',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'N1',
      date: '2027-01-07',
      start: null,
      end: null,
      timeLabel: 'Sau ca sáng',
      type: 'Nghỉ',
      task: 'Ăn trưa, uống nước, di chuyển. Nếu còn dư giờ chỉ nhìn 3 thẻ quen tối đa 10 phút',
      target: 'Có mặt trước ca chiều theo quy định trường',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    },
    {
      id: 'E3',
      date: '2027-01-07',
      start: '13:00',
      end: null,
      timeLabel: '13:00',
      type: 'Thi',
      task: 'XSTK tự luận, mang Casio',
      target: 'Đọc đề, phân bổ giờ theo điểm và rà kết luận',
      weekId: 'week-3',
      mockPairId: null,
      isMiniTest: false,
      isReviewSlot: false
    }
  ];

  const MOCK_EXAMS = {
    intro:
      'Cả hai đề tạm đặt 120 phút vì chưa biết thời lượng thật. Hai hàng liên tiếp của mỗi đề là một lần thi. Nếu biết thời lượng, đổi đồng hồ, dùng phần trống ngay sau đề nếu cần và giữ buổi chữa lỗi. Không mặc định 4 câu có điểm bằng nhau.',
    'mock-d': {
      id: 'mock-d',
      label: '29/12 · Đề tự soạn D',
      subject: 'D',
      date: '2026-12-29',
      pairIds: ['T15', 'T16'],
      reviewIds: ['T17', 'T18'],
      defaultDurationMinutes: 120,
      instructions:
        'Làm trong Code::Blocks, đóng mạng, AI và tài liệu. Mỗi câu một chương trình đọc stdin, ghi stdout. Dành 5 phút đọc đề, khoảng 25 phút mỗi câu, 15 phút cuối kiểm tra. Chỉ hiện ví dụ sau khi bắt đầu.',
      questions: [
        {
          id: 'q1',
          title: 'Câu 1 · Sinh hoán vị',
          prompt:
            'Nhập n từ 1 đến 8. In từng hoán vị của 1..n theo thứ tự từ điển, mỗi dòng một hoán vị, các số cách nhau một khoảng trắng.',
          example: 'n=3 có 6 dòng từ 1 2 3 đến 3 2 1.'
        },
        {
          id: 'q2',
          title: 'Câu 2 · Kiểm tra ngoặc bằng Stack',
          prompt:
            'Nhập một chuỗi không rỗng tối đa 100000 ký tự gồm ()[]{}. In YES nếu ngoặc cân bằng và lồng đúng, ngược lại NO.',
          example: '([)] cho NO.'
        },
        {
          id: 'q3',
          title: 'Câu 3 · BFS khoảng cách đồ thị vô hướng',
          prompt:
            'Nhập n m s rồi m cặp đỉnh của đồ thị vô hướng không trọng số, đỉnh 1..n, n≤100000, m≤200000. In khoảng cách từ s đến từng đỉnh theo thứ tự, -1 nếu không tới được.',
          example: 'Với n=4, s=1, cạnh 1–2 và 2–3, kết quả 0 1 2 -1.'
        },
        {
          id: 'q4',
          title: 'Câu 4 · BST — số lá và chiều cao',
          prompt:
            'Nhập n từ 1 đến 1000 và n khóa nguyên phân biệt theo thứ tự chèn BST. In số lá và chiều cao tính theo số nút.',
          example: 'Dãy 5 3 7 2 cho 2 3. Tự kiểm tra cây chỉ có gốc.'
        }
      ]
    },
    'mock-x': {
      id: 'mock-x',
      label: '04/01 · Đề X',
      subject: 'X',
      date: '2027-01-04',
      pairIds: ['T59', 'T60'],
      reviewIds: ['T61', 'T62'],
      defaultDurationMinutes: 120,
      instructions:
        'Dùng đề chưa mở, giấy trắng, Casio, không xem lời giải. Nếu đề thật có thời lượng ghi sẵn thì lấy mốc đó. Khi không có đáp án, tách câu chưa xác minh khỏi câu đúng. Nếu thiếu đề nguyên vẹn, ghép các câu chưa làm trong giáo trình về xác suất, phân phối và suy luận thống kê theo phạm vi đã đối chiếu.',
      questions: [
        {
          id: 'xq1',
          title: 'Câu 1 · Đề tự luận giữ kín',
          prompt: 'Ghi thời gian bắt đầu, các bước trung gian và đánh dấu trạng thái xác minh đáp án.',
          example: 'Nếu không có đáp án chính thức, đánh dấu "Chưa xác minh".'
        },
        {
          id: 'xq2',
          title: 'Câu 2 · Đề tự luận giữ kín',
          prompt: 'Kiểm tra điều kiện áp dụng công thức và trình bày đủ giả thuyết / biến cố.',
          example: 'Dùng Casio kiểm tra lại kết quả số học.'
        },
        {
          id: 'xq3',
          title: 'Câu 3 · Đề tự luận giữ kín',
          prompt: 'Phân bổ giờ theo điểm từng câu, không mặc định mọi câu có điểm bằng nhau.',
          example: 'Ghi lại bước dễ nhầm để tạo thẻ ôn sau thi.'
        },
        {
          id: 'xq4',
          title: 'Câu 4 · Rà soát 10 phút cuối',
          prompt: 'Rà kết luận theo ngữ cảnh đề bài, đơn vị và phạm vi xác suất trong [0, 1].',
          example: 'Khoanh rõ các câu chưa chắc chắn để ưu tiên chữa trong T61.'
        }
      ]
    }
  };

  const DAILY_CHECKLIST = [
    {
      id: 'c1',
      text: 'Đầu ngày chọn nhiệm vụ tối thiểu, ghi tên hoặc mã bài thật.'
    },
    {
      id: 'c2',
      text: 'Cuối mỗi phiên lưu minh chứng như tên file .cpp, số bài tự giải hoặc bước còn mắc.'
    },
    {
      id: 'c3',
      text: 'Trước khi đánh dấu thành thạo, tự làm lại không nhìn mẫu và thử một dữ kiện mới.'
    },
    {
      id: 'c4',
      text: 'Sau đề thử ghi lỗi, nguyên nhân, cách sửa, ngày thử lại và kết quả.'
    },
    {
      id: 'c5',
      text: 'Buổi tối tự kiểm tra, chọn việc đầu tiên cho sáng hôm sau rồi nghỉ.'
    }
  ];

  const KPI_POLICY = [
    {
      level: 'Tối thiểu',
      detail:
        'Ngày thường là khung học đầu của từng môn có trong ngày và kiểm tra tối. Với ngày thi thử, ưu tiên toàn đề và buổi chữa đầu tiên thay cho khung đầu của môn đó. Ngày nhẹ chỉ cần phiên đầu. Ngày thi cuối không có KPI.'
    },
    {
      level: 'Chuẩn',
      detail:
        'Đủ mọi phiên D/X có trong ngày. Khi đạt KPI chuẩn được thưởng 15 phút giải trí, không phạt ngày nghỉ.'
    },
    {
      level: 'Nâng cao',
      detail:
        'Thêm một biến thể nếu xong sớm trong khung, không áp dụng ngày nhẹ.'
    }
  ];

  const DELAY_PLAYBOOK = [
    {
      id: 'd1',
      title: 'Trễ dưới 30 phút',
      detail: 'Bỏ biến thể, giữ bài tự làm.'
    },
    {
      id: 'd2',
      title: 'Trễ một phiên',
      detail:
        'Đưa phần quan trọng nhất vào R gần nhất còn ở trước ngày ôn nhẹ, tối đa 50 phút. Nếu R đã qua, thay một bài lặp cùng môn.'
    },
    {
      id: 'd3',
      title: 'Trễ cả ngày',
      detail:
        'Giữ thi thử và chữa lỗi, rút D còn một mẫu tự viết mỗi chủ đề, bỏ biến thể BST khó. Với X giữ phần nền và dạng nhiều điểm theo đề thật, giảm bài trùng, chứng minh dài và dạng ít điểm. Không đẩy bài sang đêm, ngày ôn nhẹ hoặc sau giờ thi. Khi không thể bù, ghi rõ phần bỏ và số phút thiếu.'
    }
  ];

  const ERROR_CATEGORIES = [
    'Hiểu đề',
    'Thuật toán',
    'Cú pháp',
    'Test biên',
    'Chọn công thức',
    'Tính toán / Casio',
    'Trình bày tự luận',
    'Khác'
  ];

  const ONTHI_DATA = {
    STORAGE_KEY,
    SCHEMA_VERSION,
    TIMEZONE,
    PLAN_START,
    PLAN_END,
    EXAM_DATES,
    FIRST_ACTION,
    ALLOCATION,
    RHYTHM_RULES,
    WEEKS,
    DAYS_META,
    SCHEDULE,
    MOCK_EXAMS,
    DAILY_CHECKLIST,
    KPI_POLICY,
    DELAY_PLAYBOOK,
    ERROR_CATEGORIES
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ONTHI_DATA;
  } else {
    globalScope.ONTHI_DATA = ONTHI_DATA;
  }
})(typeof window !== 'undefined' ? window : globalThis);
