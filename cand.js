/* 고를 수 있는 펜 후보. 견본.html에서 고르면 기본 화면의 펜, 연필, 색칠이 바뀐다. */
'use strict';
window.CAND = {
  펜: [
    ['a', '만화 펜', '누르면 확 굵어지고 끝이 뾰족하게 빠져요', { size: 9, space: 4, min: 3, spd: 12, stab: 15, taper: 70 }],
    ['b', '거친 만화 펜', '잉크가 종이에 살짝 걸려서 가장자리가 까슬해요', { size: 9, flow: 100, hard: 92, space: 5, min: 6, pFlow: true, fe: .15, grain: 38, jit: 7, stab: 12, taper: 55 }],
    ['c', '둥근 펜', '굵기가 거의 안 변해서 낙서하기 편해요', { size: 7, space: 6, min: 72, stab: 18, taper: 10 }],
    ['d', '붓끝 펜', '가늘었다가 아주 굵게, 머리카락 그리기에 좋아요', { size: 20, space: 3, min: 1, spd: 20, stab: 18, taper: 110 }],
    ['e', '볼펜', '일정한 굵기에 힘 주면 진해져요', { size: 4.5, op: 92, flow: 92, hard: 80, space: 7, min: 70, pFlow: true, fe: .6, grain: 30, stab: 10 }],
    ['g', '낙서 잉크펜', '러프랑 낙서용. 살짝 번지고 손맛이 나요', { size: 11, flow: 100, space: 5, min: 28, pFlow: true, fe: .12, tip: 'dryink', spin: true, grain: 16, jit: 5, stab: 8, taper: 25 }],
    ['h', '마른 잉크', '까만데 가장자리가 부스러져요', { size: 17, flow: 100, space: 6, min: 18, pFlow: true, fe: .2, tip: 'dryink', spin: true, grain: 58, jit: 10, stab: 12, taper: 50 }],
    ['f', '사인펜', '굵기도 진하기도 똑같이 또렷해요', { size: 8, space: 6, pSize: false, stab: 14 }],
  ],
  연필: [
    ['a', '심 뾰족한 연필', '얇고 선명해서 선 따기에 좋아요', { size: 5, op: 92, flow: 90, space: 9, min: 50, pFlow: true, fe: .9, tip: 'lead', hard: 60, grain: 55, jit: 6, tilt: 100, stab: 8 }],
    ['b', '진한 연필', '결이 촘촘하고 까맣게 잘 칠해져요', { size: 13, op: 96, flow: 95, space: 7, min: 42, pFlow: true, fe: .75, tip: 'lead', hard: 60, grain: 70, jit: 8, tilt: 100, stab: 8 }],
    ['c', '눕힌 연필', '넓고 종이 결이 많이 보여요. 명암용', { size: 34, op: 85, flow: 78, space: 6, min: 70, pFlow: true, fe: 1, tip: 'lead', hard: 60, round: 45, angle: 35, grain: 92, jit: 8, stab: 5 }],
    ['d', '샤프', '가늘고 연하고 일정해요', { size: 3, op: 82, flow: 88, hard: 75, space: 10, min: 80, pFlow: true, fe: .8, grain: 40, jit: 6, stab: 12 }],
    ['e', '색연필', '겹칠수록 진해지고 왁스 느낌이 나요', { size: 12, op: 78, flow: 88, space: 7, min: 65, pFlow: true, fe: 1, tip: 'lead', hard: 60, grain: 88, jit: 6, blend: 'multiply', stab: 8 }],
    ['f', '목탄', '부스러지고 거칠어요', { size: 26, op: 94, flow: 90, space: 6, min: 30, pFlow: true, fe: .6, tip: 'lead', hard: 30, grain: 100, jit: 22, tilt: 50, stab: 4 }],
  ],
  색칠: [
    ['a', '셀 채색', '경계가 딱 떨어지는 애니 채색', { size: 40, space: 4, min: 60, stab: 12 }],
    ['b', '물감 섞기', '아래 색이랑 섞이면서 칠해져요', { size: 40, flow: 88, hard: 70, space: 5, min: 60, pFlow: true, fe: .8, mode: 'mix', stab: 8 }],
    ['c', '붓 자국', '붓털 자국이 남는 두꺼운 물감', { size: 40, flow: 97, hard: 90, space: 3, min: 50, pFlow: true, fe: .35, tip: 'hairs', dir: true, split: true, cj: 5, stab: 10 }],
    ['d', '수채', '가장자리가 울퉁불퉁하고 물이 고여요', { size: 62, op: 50, flow: 100, space: 24, min: 62, tip: 'blob', spin: true, sj: 14, jit: 8, edge: 96, blend: 'multiply', stab: 10 }],
    ['e', '마커', '겹치면 진해지는 알코올 마커', { size: 32, op: 52, space: 4, pSize: false, tip: 'flat', round: 55, angle: 60, blend: 'multiply', stab: 12 }],
    ['g', '둥근 붓', '프로크리에이트 느낌. 세게는 꽉, 살살은 옅게', { size: 44, flow: 98, hard: 72, space: 4, min: 24, pFlow: true, fe: 1.1, stab: 8 }],
    ['f', '부드러운 붓', '번지듯 부드러운 명암', { size: 80, flow: 55, hard: 0, space: 6, min: 70, pFlow: true, fe: 1, stab: 6 }],
  ],
  붓: [
    ['a', '붓펜', '세게는 까맣게, 끝은 갈라지며 빠져요', { size: 28, flow: 100, hard: 94, space: 2, min: 4, pFlow: true, fe: .1, tip: 'hairs', split: true, dir: true, spd: 14, stab: 16, taper: 100 }],
    ['b', '마른 먹', '처음부터 결이 갈라져요', { size: 34, flow: 100, space: 2, min: 35, pFlow: true, fe: .15, tip: 'hairs1', dir: true, grain: 26, stab: 12, taper: 40 }],
    ['c', '먹 번짐', '물 많은 붓처럼 스며들어요', { size: 46, op: 84, flow: 100, space: 18, min: 28, tip: 'blob', spin: true, sj: 10, edge: 62, jit: 6, blend: 'multiply', stab: 12 }],
    ['e', '눈썹 붓', '쓱 그으면 결이 보이면서 빠져요', { size: 22, flow: 82, space: 2, min: 10, pFlow: true, fe: .9, tip: 'hairs', split: true, dir: true, stab: 14, taper: 130 }],
    ['d', '납작붓', '방향에 따라 굵기가 달라져요', { size: 26, space: 2, min: 80, tip: 'flat', round: 18, angle: 45, stab: 14 }],
  ],
};
for (const g in CAND) CAND[g] = CAND[g].map(([k, name, note, b]) => ({ k, name, note, b: Object.assign({}, Brush.BASE, b, { id: `pick-${g}-${k}`, name, group: { 펜: '펜', 연필: '연필', 색칠: '물감', 붓: '펜' }[g] }) }));
/* 고른 펜 */
window.PICK0 = { 펜: 'a', 연필: 'f', 색칠: 'g', 붓: 'a' };
