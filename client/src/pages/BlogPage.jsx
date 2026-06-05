import React, { useEffect } from 'react';
import { Newspaper } from 'lucide-react';
import { PublicLayout } from '../components/ui';

export default function BlogPage() {
  // Ensure the page always starts at the top when navigating here
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    // Dynamically insert the Soro script on component mount
    const script = document.createElement('script');
    script.src = 'https://app.trysoro.com/api/embed/283c1a26-f192-46b7-b682-f09b31cdcbba';
    script.defer = true;
    document.body.appendChild(script);

    return () => {
      // Cleanup the script on unmount
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  return (
    <PublicLayout>
      <div className="min-h-screen bg-[#F8FAFC]">
        {/* Header Section */}
        <section className="relative overflow-hidden border-b border-slate-200/60 bg-white pt-16 pb-14 lg:pt-24 lg:pb-20">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.08),transparent_50%),radial-gradient(circle_at_top_left,rgba(229,169,61,0.05),transparent_50%)] pointer-events-none" />
          <div className="relative mx-auto max-w-[1500px] px-6 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#cfe0f2] bg-white px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-[#245c9d] shadow-sm mb-6">
              <Newspaper className="h-4 w-4 text-[#E5A93D]" />
              Tradafy Blog
            </div>
            <h1 className="text-4xl font-black tracking-tight text-[#0A2540] md:text-5xl lg:text-6xl mb-5 drop-shadow-sm">
              Our Insights & Articles
            </h1>
            <p className="mx-auto max-w-2xl text-[17px] text-slate-500 font-medium">
              Read our latest blogs, updates, and analyses about global trade and bulk commodities.
            </p>
          </div>
        </section>

        {/* Soro Embed Container Section */}
        <section className="mx-auto max-w-[1500px] px-6 py-12 lg:py-16">
          <div id="soro-blog" className="w-full bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-[0_8px_30px_rgba(10,37,64,0.06)] min-h-[500px]">
            {/* Soro blog script will render blog inside here */}
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mb-4"></div>
              <p className="text-sm font-medium">Loading Tradafy Blog...</p>
            </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
