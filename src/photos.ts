/** The photos on /photos: drawn plates, each with the size it is drawn at so a print holds its box before it arrives. */
export interface PhotoEntry {
  name: string;
  file: string;
  width: number;
  height: number;
  caption: string;
  /** the frame the camera numbered it, as a print's file name carries */
  frame: string;
  place: string;
  /** the local time it was taken at */
  time: string;
}

export const PHOTOS: PhotoEntry[] = [
  {
    name: 'karlsruhe-afternoon',
    file: '/photos/karlsruhe-afternoon.svg',
    width: 1600,
    height: 1067,
    caption: '卡尔苏厄的午后',
    frame: 'KAR 01',
    place: 'Karlsruhe',
    time: '15:20',
  },
  {
    name: 'tram-in-the-rain',
    file: '/photos/tram-in-the-rain.svg',
    width: 1067,
    height: 1600,
    caption: '雨天里的电车站',
    frame: 'KAR 02',
    place: 'Karlsruhe',
    time: '17:42',
  },
  {
    name: 'schlossgarten-morning',
    file: '/photos/schlossgarten-morning.svg',
    width: 1200,
    height: 1200,
    caption: '王宫花园的清晨',
    frame: 'KAR 03',
    place: 'Schlossgarten',
    time: '07:10',
  },
  {
    name: 'kitchen-sill',
    file: '/photos/kitchen-sill.svg',
    width: 1600,
    height: 900,
    caption: '窗台上的罐子',
    frame: 'KAR 04',
    place: 'Kitchen',
    time: '10:05',
  },
];
