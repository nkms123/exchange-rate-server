const { ApolloServer, gql } = require('apollo-server');
const mongoose = require('mongoose');

// 1. 몽고DB 연결
const MONGODB_URI = "mongodb://127.0.0.1:27017/exchange-rate-db";
mongoose.connect(MONGODB_URI)
  .then(() => console.log("✅ 데이터베이스(MongoDB) 연결 성공!"))
  .catch(err => console.error("❌ 데이터베이스 연결 실패:", err));

// 2. 몽고DB 스키마 정의
const ExchangeSchema = new mongoose.Schema({
  src: String,
  tgt: String,
  rate: Number,
  date: String
});
// (중복 저장 방지를 위해 복합 인덱스 설정 권장)
ExchangeSchema.index({ src: 1, tgt: 1, date: 1 }, { unique: true });

const ExchangeModel = mongoose.model('ExchangeRate', ExchangeSchema);

// 3. GraphQL 명세 (제공해주신 스펙 그대로 적용)
const typeDefs = gql`
  type Query {
    "환율조회"
    getExchangeRate(src: String!, tgt: String!): ExchangeInfo
  }

  type Mutation {
    "환율등록, src, tgt, date에 대해서 upsert"
    postExchangeRate(info: InputUpdateExchangeInfo): ExchangeInfo
    "환율삭제, 해당일자의 해당 통화간 환율을 삭제"
    deleteExchangeRate(info: InputDeleteExchangeInfo): ExchangeInfo
  }

  "환율업데이트정보 Input"
  input InputUpdateExchangeInfo {
    src: String!
    tgt: String!
    rate: Float!
    date: String
  }

  "환율삭제 Input"
  input InputDeleteExchangeInfo {
    src: String!
    tgt: String!
    date: String!
  }

  "환율정보"
  type ExchangeInfo {
    src: String!
    tgt: String!
    rate: Float!
    date: String!
  }
`;

// 4. 리졸버 (로직 구현)
const resolvers = {
Query: {
    getExchangeRate: async (_, { src, tgt }) => {
      // 1. [특수 로직] 같은 통화면 무조건 1 리턴 (날짜는 오늘 날짜)
      if (src === tgt) {
        return { 
          src, 
          tgt, 
          rate: 1, 
          date: new Date().toISOString().split('T')[0] 
        };
      }

      // 2. [정방향 조회] (예: USD -> KRW 찾기)
      //"가장 최신 날짜" 1개를 가져옴
      const directData = await ExchangeModel.findOne({ src, tgt }).sort({ date: -1 });
      
      // 정방향 데이터가 있으면 그대로 리턴
      if (directData) {
        return directData;
      }

      // 3. [역방향 조회] (예: KRW -> USD 찾기)
      // 설명: 내 건 없지만, 반대편(tgt -> src) 데이터가 있는지 찾아봄
      const reverseData = await ExchangeModel.findOne({ src: tgt, tgt: src }).sort({ date: -1 });

      // 환율은 뒤집고(1/rate), 날짜는 "그 데이터의 날짜"를 그대로 씁니다.
      if (reverseData) {
        return {
          src: src,                   // 요청한 소스 (예: KRW)
          tgt: tgt,                   // 요청한 타겟 (예: USD)
          rate: 1 / reverseData.rate, // 환율 역수 계산 (1 나누기 환율)
          date: reverseData.date      // [중요] "찾은 그 데이터"의 날짜를 사용 (날짜 일치시킴)
        };
      }

      // 4. 둘 다 없으면 진짜 없는 것
      return null; 
    }
  },
  Mutation: {
    postExchangeRate: async (_, { info }) => {
      let { src, tgt, rate, date } = info;

      // 날짜가 없으면 오늘 날짜로 설정
      if (!date) {
        date = new Date().toISOString().split('T')[0];
      }

      // 같은 통화면 강제로 rate 1로 설정 (테스트 스크립트 2번 로직)
      if (src === tgt) {
        rate = 1;
      }

      // Upsert (있으면 수정, 없으면 생성)
      // findOneAndUpdate(검색조건, 수정내용, 옵션)
      const updatedData = await ExchangeModel.findOneAndUpdate(
        { src, tgt, date }, // 조건: 통화쌍과 날짜가 일치하는지
        { src, tgt, rate, date }, // 내용: 업데이트할 값
        { new: true, upsert: true } // 옵션: 업데이트 후 값 반환(new), 없으면 생성(upsert)
      );

      return updatedData;
    },
    deleteExchangeRate: async (_, { info }) => {
      const { src, tgt, date } = info;
      
      // 삭제 후 삭제된 문서 반환
      const deletedData = await ExchangeModel.findOneAndDelete({ src, tgt, date });
      return deletedData;
    }
  }
};

// 5. 서버 실행
const server = new ApolloServer({ typeDefs, resolvers });

server.listen({ port: 5110 }).then(({ url }) => {
  console.log(`🚀 서버가 정상적으로 실행되었습니다: ${url}`);
});