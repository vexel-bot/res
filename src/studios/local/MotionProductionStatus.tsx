import { motionStageLabels, type MotionStage } from './motionProductionState';

const descriptions:Record<MotionStage,string>={
  empty:'Adicione conteúdo ou prepare uma direção criativa. Nenhum vídeo foi gerado.',
  planning:'Aguardando o planejamento. Nenhuma cena é criada antes da validação e da revisão.',
  failed:'Geração não concluída. Nenhuma cena foi criada.',
  review:'Revise a direção e aplique o plano para criar cenas e camadas editáveis. Ainda não há um vídeo exportado.',
  created:'Conteúdo editável disponível. Exporte o projeto para produzir o MP4.',
  rendering:'O renderizador local está produzindo o MP4. Aguarde a conclusão.',
  completed:'MP4 exportado e disponível para reprodução. O projeto continua editável.',
};
export function MotionProductionStatus({stage,placeholder=false,detail,onReview}:{
  stage:MotionStage;placeholder?:boolean;detail?:string;onReview?:()=>void;
}){
  return <section className={`lp-production-state${placeholder?' is-placeholder':''}`} data-motion-state={stage}
    role={stage==='failed'?'alert':'status'} aria-label="Estado da produção">
    <strong>{motionStageLabels[stage]}</strong>{(placeholder || stage !== 'completed') && <p>{descriptions[stage]}</p>}{detail&&<p>{detail}</p>}
    {onReview&&<button type="button" onClick={onReview}>{stage==='completed'?'Visualizar MP4':'Ver planejamento'}</button>}
  </section>;
}
