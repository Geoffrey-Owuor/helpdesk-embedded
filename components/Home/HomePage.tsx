"use client";
import HomeNavBar from "@/components/Navigation/HomeNavBar";
import Hero from "@/components/Home/Hero";
import QuickCreateButton from "./QuickCreateButton";
import HowItWorks from "./HowItWorks";
import Features from "./Features";
import HomeNews from "./HomeNews";
import ExploreCta from "./ExploreCta";
import Footer from "@/components/Home/Footer";

const HomePage = () => {
  return (
    <div className="layout-scrollbar home-container h-dvh overflow-y-auto scroll-smooth bg-white dark:bg-neutral-950">
      <div className="mx-auto flex min-h-full max-w-6xl flex-col 2xl:max-w-7xl">
        <HomeNavBar />

        <div className="flex-1">
          {/* Headline, CTAs and the dashboard preview */}
          <Hero />

          {/* The three-step submission journey */}
          <HowItWorks />

          {/* Capability highlights */}
          <Features />

          {/* The homepage news component here */}
          <HomeNews />

          {/* Closing call to action */}
          <ExploreCta />

          {/* The quick create button */}
          <QuickCreateButton />
        </div>
        <Footer />
      </div>
    </div>
  );
};

export default HomePage;
