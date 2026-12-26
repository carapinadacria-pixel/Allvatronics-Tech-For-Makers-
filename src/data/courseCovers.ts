import makerFundamentalsCover from '../assets/images/course_cover_maker_fundamentals_1798277395663.jpg';
import designMotionCover from '../assets/images/course_cover_design_motion_1798277396537.jpg';
import electronicsCover from '../assets/images/course_cover_electronics_1798273265559.jpg';
import roboticsCover from '../assets/images/course_cover_robotics_1798273265841.jpg';
import programmingCover from '../assets/images/course_cover_programming_1798273265988.jpg';
import automationCover from '../assets/images/course_cover_automation_1798273269201.jpg';
import iotAiCover from '../assets/images/course_cover_iot_ai_1798273268078.jpg';
import networkingCover from '../assets/images/course_cover_networking_1798273268819.jpg';

export const COURSE_COVER_BY_AREA: Record<string, string> = {
  geral: makerFundamentalsCover,
  electronica: electronicsCover,
  robotica: roboticsCover,
  programacao: programmingCover,
  automacao: automationCover,
  'iot-ia': iotAiCover,
  redes: networkingCover,
  'design-motion': designMotionCover,
};
