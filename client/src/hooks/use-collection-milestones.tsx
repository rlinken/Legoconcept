import { useState, useEffect } from 'react';
import { CollectionItemWithDetails, LegoSet } from '@shared/schema';

export type MilestoneType = {
  id: string;
  type: "collection_size" | "value" | "roi" | "rarity" | "theme_complete";
  value: number | string;
  threshold: number | string;
  icon: "trophy" | "star" | "award" | "trending" | "zap";
  title: string;
  description: string;
};

// Define all collection-related milestones
const COLLECTION_MILESTONES: MilestoneType[] = [
  // Collection size milestones
  {
    id: 'collection_size_10',
    type: 'collection_size',
    value: 10,
    threshold: 10,
    icon: 'trophy',
    title: 'Collector Apprentice',
    description: 'You\'ve added 10 sets to your collection! Your LEGO journey is just beginning!'
  },
  {
    id: 'collection_size_25',
    type: 'collection_size',
    value: 25,
    threshold: 25,
    icon: 'trophy',
    title: 'Determined Collector',
    description: 'With 25 sets, your collection is growing impressively!'
  },
  {
    id: 'collection_size_50',
    type: 'collection_size',
    value: 50,
    threshold: 50,
    icon: 'trophy',
    title: 'Master Collector',
    description: 'Reaching 50 sets proves your dedication to LEGO collecting!'
  },
  {
    id: 'collection_size_100',
    type: 'collection_size',
    value: 100,
    threshold: 100,
    icon: 'trophy',
    title: 'Legendary Collector',
    description: '100 sets! Your collection is truly impressive!'
  },
  
  // Collection value milestones
  {
    id: 'collection_value_1000',
    type: 'value',
    value: '$1,000',
    threshold: 1000,
    icon: 'trending',
    title: 'Growing Investment',
    description: 'Your collection has reached $1,000 in value!'
  },
  {
    id: 'collection_value_5000',
    type: 'value',
    value: '$5,000',
    threshold: 5000,
    icon: 'trending',
    title: 'Valuable Collection',
    description: 'Your collection is now worth $5,000!'
  },
  {
    id: 'collection_value_10000',
    type: 'value',
    value: '$10,000',
    threshold: 10000,
    icon: 'trending',
    title: 'Premium Collection',
    description: 'Reaching $10,000 in value makes your collection truly premium!'
  },
  
  // ROI milestones
  {
    id: 'roi_25',
    type: 'roi',
    value: '25%',
    threshold: 25,
    icon: 'zap',
    title: 'Smart Investor',
    description: 'Your collection has grown 25% in value since purchase!'
  },
  {
    id: 'roi_50',
    type: 'roi',
    value: '50%',
    threshold: 50,
    icon: 'zap',
    title: 'Savvy Investor',
    description: 'You\'ve achieved 50% return on your LEGO investments!'
  },
  {
    id: 'roi_100',
    type: 'roi',
    value: '100%',
    threshold: 100,
    icon: 'zap',
    title: 'Investment Master',
    description: 'Doubling your investment with 100% ROI is a remarkable achievement!'
  },
  
  // Theme completion milestones
  {
    id: 'theme_complete',
    type: 'theme_complete',
    value: 'Complete Theme',
    threshold: 'Any',
    icon: 'star',
    title: 'Theme Collector',
    description: 'You\'ve completed a full LEGO theme collection!'
  },
  
  // Rarity milestones
  {
    id: 'rare_set_5',
    type: 'rarity',
    value: '5 Rare Sets',
    threshold: 5,
    icon: 'award',
    title: 'Rare Collector',
    description: 'You own 5 retired or rare LEGO sets!'
  }
];

// Track milestones achievement in localStorage
const MILESTONES_STORAGE_KEY = 'bricktrax_achieved_milestones';

export function useCollectionMilestones(collection: CollectionItemWithDetails[]) {
  const [achievedMilestones, setAchievedMilestones] = useState<string[]>([]);
  const [latestMilestone, setLatestMilestone] = useState<MilestoneType | null>(null);
  
  // Load previously achieved milestones from localStorage
  useEffect(() => {
    try {
      const savedMilestones = localStorage.getItem(MILESTONES_STORAGE_KEY);
      if (savedMilestones) {
        setAchievedMilestones(JSON.parse(savedMilestones));
      }
    } catch (error) {
      console.error('Error loading achieved milestones:', error);
    }
  }, []);

  // Save achieved milestones to localStorage
  const saveMilestones = (milestones: string[]) => {
    try {
      localStorage.setItem(MILESTONES_STORAGE_KEY, JSON.stringify(milestones));
    } catch (error) {
      console.error('Error saving achieved milestones:', error);
    }
  };

  // Check for newly achieved milestones whenever the collection changes
  useEffect(() => {
    if (!collection || collection.length === 0) return;
    
    const newMilestones: MilestoneType[] = [];
    const newAchievedIds: string[] = [...achievedMilestones];
    
    // Collection size milestones
    const collectionSizeMilestones = COLLECTION_MILESTONES.filter(m => 
      m.type === 'collection_size' && 
      collection.length >= (m.threshold as number) &&
      !achievedMilestones.includes(m.id)
    );
    
    // Collection value milestones
    const totalValue = collection.reduce((sum, item) => sum + item.legoSet.currentValue, 0);
    const valueMilestones = COLLECTION_MILESTONES.filter(m => 
      m.type === 'value' && 
      totalValue >= (m.threshold as number) &&
      !achievedMilestones.includes(m.id)
    );
    
    // ROI milestones
    const totalInvestment = collection.reduce((sum, item) => sum + item.purchasePrice, 0);
    const totalROI = totalValue > 0 && totalInvestment > 0 
      ? ((totalValue - totalInvestment) / totalInvestment) * 100 
      : 0;
    
    const roiMilestones = COLLECTION_MILESTONES.filter(m => 
      m.type === 'roi' && 
      totalROI >= (m.threshold as number) &&
      !achievedMilestones.includes(m.id)
    );
    
    // Retired/rare sets milestones
    const retiredSets = collection.filter(item => item.legoSet.isRetired);
    const rarityMilestones = COLLECTION_MILESTONES.filter(m => 
      m.type === 'rarity' && 
      retiredSets.length >= (m.threshold as number) &&
      !achievedMilestones.includes(m.id)
    );
    
    // Theme completion milestones
    const themeGroups = collection.reduce((groups, item) => {
      const theme = item.legoSet.theme;
      if (!groups[theme]) {
        groups[theme] = [];
      }
      groups[theme].push(item);
      return groups;
    }, {} as Record<string, CollectionItemWithDetails[]>);
    
    // Check if any theme has 5+ sets (simplified theme completion logic)
    const completedThemes = Object.keys(themeGroups).filter(theme => 
      themeGroups[theme].length >= 5
    );
    
    const themeCompletionMilestone = COLLECTION_MILESTONES.find(m => 
      m.type === 'theme_complete' && 
      !achievedMilestones.includes(m.id) &&
      completedThemes.length > 0
    );
    
    if (themeCompletionMilestone && completedThemes.length > 0) {
      // Create a custom theme milestone for each completed theme (but only trigger once)
      completedThemes.forEach(theme => {
        const themeId = `theme_complete_${theme.toLowerCase().replace(/\s+/g, '_')}`;
        if (!achievedMilestones.includes(themeId)) {
          const customMilestone = {
            ...themeCompletionMilestone,
            id: themeId,
            title: `${theme} Theme Collector`,
            description: `You've collected 5+ sets from the ${theme} theme!`,
            value: theme
          };
          newMilestones.push(customMilestone);
          newAchievedIds.push(themeId);
        }
      });
    }
    
    // Combine all new milestones
    newMilestones.push(
      ...collectionSizeMilestones,
      ...valueMilestones,
      ...roiMilestones,
      ...rarityMilestones
    );
    
    // Update achieved milestones
    collectionSizeMilestones.forEach(m => newAchievedIds.push(m.id));
    valueMilestones.forEach(m => newAchievedIds.push(m.id));
    roiMilestones.forEach(m => newAchievedIds.push(m.id));
    rarityMilestones.forEach(m => newAchievedIds.push(m.id));
    
    // If there are new milestones, update state and storage
    if (newMilestones.length > 0) {
      // Sort by significance (highest threshold first)
      newMilestones.sort((a, b) => {
        if (typeof a.threshold === 'number' && typeof b.threshold === 'number') {
          return b.threshold - a.threshold;
        }
        return 0;
      });
      
      // Set the most significant achievement as the latest milestone
      setLatestMilestone(newMilestones[0]);
      setAchievedMilestones(newAchievedIds);
      saveMilestones(newAchievedIds);
    }
  }, [collection, achievedMilestones]);

  // Reset the latest milestone (call after displaying)
  const clearLatestMilestone = () => {
    setLatestMilestone(null);
  };

  // Manually check for a specific milestone type
  const checkMilestonesByType = (type: MilestoneType['type']) => {
    return COLLECTION_MILESTONES.filter(m => 
      m.type === type && 
      achievedMilestones.includes(m.id)
    );
  };
  
  // Get all achieved milestones
  const getAllAchievedMilestones = () => {
    return COLLECTION_MILESTONES.filter(m => 
      achievedMilestones.includes(m.id)
    );
  };

  return {
    latestMilestone,
    clearLatestMilestone,
    achievedMilestones,
    checkMilestonesByType,
    getAllAchievedMilestones
  };
}