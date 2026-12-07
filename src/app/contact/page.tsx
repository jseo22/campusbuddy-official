import Link from 'next/link';
export const metadata={title:'서비스 문의 | 캠퍼스 버디'};
export default function ContactPage(){
 const email=process.env.SUPPORT_EMAIL?.trim();
 const valid=email&&/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email);
 return <main className="policy-page"><h1>서비스 문의</h1><p>캠퍼스 버디는 연세대학교 공식 서비스가 아닌 독립 베타 서비스예요.</p><h2>오류 및 개선 의견</h2><p>잘못된 정보나 불편한 점은 <Link href="/feedback">의견 남기기</Link>에서 알려주세요. 답변을 보장하는 문의 채널은 아니에요. 이름, 학번, 연락처 등 개인정보는 입력하지 말아 주세요.</p><h2>개인정보 관련 문의</h2>{valid?<p>운영 문의: <a href={`mailto:${email}`}>{email}</a></p>:<p>운영자 연락처를 준비 중이에요. 개인정보 요청을 받을 연락처를 설정하기 전에는 공개 홍보를 진행하지 않습니다.</p>}<p>학교 행정 업무 자체에 대한 문의는 해당 학교 담당 부서에 직접 확인해 주세요.</p><Link href="/privacy">개인정보 처리방침</Link><br/><Link className="policy-back" href="/">홈으로 돌아가기</Link></main>;
}
