import { createFileRoute } from '@tanstack/react-router';
import Hero from '../sections/Hero';
import BrandValue from '../sections/BrandValue';
import LessonSnippet from '../sections/LessonSnippet';
import TeachingProcess from '../sections/TeachingProcess';
import Stats from '../sections/Stats';
import Multimodal from '../sections/Multimodal';
import SubjectMatrix from '../sections/SubjectMatrix';
import Comparison from '../sections/Comparison';
import KnowledgeAssets from '../sections/KnowledgeAssets';
import QuoteWall from '../sections/QuoteWall';
import About from '../sections/About';
import CTA from '../sections/CTA';

function HomePage() {
  return (
    <main className="relative">
      <Hero />
      <BrandValue />
      <LessonSnippet />
      <TeachingProcess />
      <Stats />
      <Multimodal />
      <SubjectMatrix />
      <Comparison />
      <KnowledgeAssets />
      <QuoteWall />
      <About />
      <CTA />
    </main>
  );
}

export const Route = createFileRoute('/')({
  component: HomePage,
});
