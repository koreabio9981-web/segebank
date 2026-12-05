// 간단한 JSON 파일 저장소 (직원 20명 규모에 충분)
// 쓰기 시 임시 파일에 먼저 쓰고 이름을 바꿔서, 저장 중 장애가 나도 파일이 깨지지 않게 함.
const fs = require('fs');
const path = require('path');
const { COURSES } = require('./courses');

function emptyData() {
  return {
    employees: [],     // { id, name, dept, jobType, isExecutive, active, joinedAt }
    courses: COURSES.map((c) => ({ ...c })),
    completions: [],   // { id, employeeId, courseId, completedAt, period, method, evidence, recordedBy }
    designations: [],  // { id, role, employeeId, startedAt, endedAt, reason, assignedBy, tokenHash }
    seq: 1,
  };
}

class Store {
  constructor(filePath) {
    this.filePath = filePath;
    if (filePath && fs.existsSync(filePath)) {
      this.data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } else {
      this.data = emptyData();
      this.save();
    }
  }

  nextId(prefix) {
    const id = `${prefix}_${this.data.seq}`;
    this.data.seq += 1;
    return id;
  }

  save() {
    if (!this.filePath) return; // 테스트용 메모리 모드
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.filePath);
  }
}

module.exports = { Store };
