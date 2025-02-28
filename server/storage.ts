import {
  users,
  legoSets,
  userCollections,
  marketListings,
  marketTransactions,
  type User,
  type LegoSet,
  type UserCollection,
  type MarketListing,
  type MarketTransaction,
  type InsertUser,
  type InsertLegoSet,
  type InsertUserCollection,
  type InsertMarketListing,
  type InsertMarketTransaction,
  type CollectionItemWithDetails,
  type MarketListingWithDetails
} from "@shared/schema";

// modify the interface with any CRUD methods you need
export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Lego set methods
  getLegoSet(id: number): Promise<LegoSet | undefined>;
  getLegoSetByNumber(setNumber: string): Promise<LegoSet | undefined>;
  getLegoSets(limit?: number, offset?: number): Promise<LegoSet[]>;
  createLegoSet(legoSet: InsertLegoSet): Promise<LegoSet>;
  updateLegoSet(id: number, legoSet: Partial<LegoSet>): Promise<LegoSet | undefined>;
  searchLegoSets(query: string): Promise<LegoSet[]>;
  
  // User collection methods
  getUserCollection(id: number): Promise<UserCollection | undefined>;
  getUserCollections(userId: number): Promise<CollectionItemWithDetails[]>;
  createUserCollection(collection: InsertUserCollection): Promise<UserCollection>;
  updateUserCollection(id: number, collection: Partial<UserCollection>): Promise<UserCollection | undefined>;
  deleteUserCollection(id: number): Promise<boolean>;
  
  // Market listing methods
  getMarketListings(limit?: number, offset?: number): Promise<MarketListingWithDetails[]>;
  getMarketListing(id: number): Promise<MarketListing | undefined>;
  createMarketListing(listing: InsertMarketListing): Promise<MarketListing>;
  updateMarketListing(id: number, listing: Partial<MarketListing>): Promise<MarketListing | undefined>;
  deleteMarketListing(id: number): Promise<boolean>;
  
  // Market transaction methods
  createMarketTransaction(transaction: InsertMarketTransaction): Promise<MarketTransaction>;
  getMarketTransactionsByUser(userId: number): Promise<MarketTransaction[]>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private legoSets: Map<number, LegoSet>;
  private userCollections: Map<number, UserCollection>;
  private marketListings: Map<number, MarketListing>;
  private marketTransactions: Map<number, MarketTransaction>;
  
  private userIdCounter: number;
  private legoSetIdCounter: number;
  private collectionIdCounter: number;
  private listingIdCounter: number;
  private transactionIdCounter: number;

  constructor() {
    this.users = new Map();
    this.legoSets = new Map();
    this.userCollections = new Map();
    this.marketListings = new Map();
    this.marketTransactions = new Map();
    
    this.userIdCounter = 1;
    this.legoSetIdCounter = 1;
    this.collectionIdCounter = 1;
    this.listingIdCounter = 1;
    this.transactionIdCounter = 1;
    
    // Initialize with some demo data
    this.initializeDemoData();
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userIdCounter++;
    const now = new Date();
    const user: User = { id, ...insertUser, createdAt: now };
    this.users.set(id, user);
    return user;
  }

  // Lego set methods
  async getLegoSet(id: number): Promise<LegoSet | undefined> {
    return this.legoSets.get(id);
  }

  async getLegoSetByNumber(setNumber: string): Promise<LegoSet | undefined> {
    return Array.from(this.legoSets.values()).find(
      (set) => set.setNumber === setNumber
    );
  }

  async getLegoSets(limit = 100, offset = 0): Promise<LegoSet[]> {
    return Array.from(this.legoSets.values())
      .sort((a, b) => a.id - b.id)
      .slice(offset, offset + limit);
  }

  async createLegoSet(insertLegoSet: InsertLegoSet): Promise<LegoSet> {
    const id = this.legoSetIdCounter++;
    const legoSet: LegoSet = { id, ...insertLegoSet };
    this.legoSets.set(id, legoSet);
    return legoSet;
  }

  async searchLegoSets(query: string): Promise<LegoSet[]> {
    query = query.toLowerCase();
    return Array.from(this.legoSets.values()).filter(
      (set) => 
        set.name.toLowerCase().includes(query) || 
        set.setNumber.toLowerCase().includes(query) ||
        set.theme.toLowerCase().includes(query)
    );
  }
  
  async updateLegoSet(id: number, legoSetUpdate: Partial<LegoSet>): Promise<LegoSet | undefined> {
    const legoSet = this.legoSets.get(id);
    if (!legoSet) return undefined;
    
    const updatedLegoSet = { ...legoSet, ...legoSetUpdate };
    this.legoSets.set(id, updatedLegoSet);
    return updatedLegoSet;
  }

  // User collection methods
  async getUserCollection(id: number): Promise<UserCollection | undefined> {
    return this.userCollections.get(id);
  }

  async getUserCollections(userId: number): Promise<CollectionItemWithDetails[]> {
    const collections = Array.from(this.userCollections.values())
      .filter((collection) => collection.userId === userId);
    
    return collections.map(collection => {
      const legoSet = this.legoSets.get(collection.setId)!;
      return { ...collection, legoSet };
    });
  }

  async createUserCollection(insertCollection: InsertUserCollection): Promise<UserCollection> {
    const id = this.collectionIdCounter++;
    const collection: UserCollection = { id, ...insertCollection };
    this.userCollections.set(id, collection);
    return collection;
  }

  async updateUserCollection(id: number, collectionUpdate: Partial<UserCollection>): Promise<UserCollection | undefined> {
    const collection = this.userCollections.get(id);
    if (!collection) return undefined;
    
    const updatedCollection = { ...collection, ...collectionUpdate };
    this.userCollections.set(id, updatedCollection);
    return updatedCollection;
  }

  async deleteUserCollection(id: number): Promise<boolean> {
    return this.userCollections.delete(id);
  }

  // Market listing methods
  async getMarketListings(limit = 100, offset = 0): Promise<MarketListingWithDetails[]> {
    const listings = Array.from(this.marketListings.values())
      .filter(listing => listing.status === "active")
      .sort((a, b) => new Date(b.listedDate).getTime() - new Date(a.listedDate).getTime())
      .slice(offset, offset + limit);
      
    return listings.map(listing => {
      const legoSet = this.legoSets.get(listing.setId)!;
      const seller = this.users.get(listing.userId)!;
      return { ...listing, legoSet, seller };
    });
  }

  async getMarketListing(id: number): Promise<MarketListing | undefined> {
    return this.marketListings.get(id);
  }

  async createMarketListing(insertListing: InsertMarketListing): Promise<MarketListing> {
    const id = this.listingIdCounter++;
    const now = new Date();
    const listing: MarketListing = { 
      id, 
      ...insertListing, 
      listedDate: now 
    };
    this.marketListings.set(id, listing);
    return listing;
  }

  async updateMarketListing(id: number, listingUpdate: Partial<MarketListing>): Promise<MarketListing | undefined> {
    const listing = this.marketListings.get(id);
    if (!listing) return undefined;
    
    const updatedListing = { ...listing, ...listingUpdate };
    this.marketListings.set(id, updatedListing);
    return updatedListing;
  }

  async deleteMarketListing(id: number): Promise<boolean> {
    return this.marketListings.delete(id);
  }

  // Market transaction methods
  async createMarketTransaction(insertTransaction: InsertMarketTransaction): Promise<MarketTransaction> {
    const id = this.transactionIdCounter++;
    const now = new Date();
    const transaction: MarketTransaction = { 
      id, 
      ...insertTransaction, 
      transactionDate: now 
    };
    this.marketTransactions.set(id, transaction);
    return transaction;
  }

  async getMarketTransactionsByUser(userId: number): Promise<MarketTransaction[]> {
    return Array.from(this.marketTransactions.values())
      .filter(transaction => 
        transaction.buyerId === userId || transaction.sellerId === userId
      );
  }

  // Initialize with demo data
  private initializeDemoData() {
    // Add demo user
    const demoUser: InsertUser = {
      username: "demo",
      password: "password123",
      email: "demo@brickvest.com"
    };
    this.createUser(demoUser);

    // Add demo lego sets
    const demoSets: InsertLegoSet[] = [
      {
        setNumber: "21327",
        name: "LEGO Ideas Typewriter",
        theme: "Ideas",
        retailPrice: 199.99,
        currentValue: 249.99,
        releaseYear: 2021,
        isRetired: false,
        pieceCount: 2079,
        imageUrl: "https://m.media-amazon.com/images/I/81PwMdksXFL._AC_SL1500_.jpg"
      },
      {
        setNumber: "10283",
        name: "NASA Space Shuttle Discovery",
        theme: "Creator Expert",
        retailPrice: 199.99,
        currentValue: 279.99,
        releaseYear: 2021,
        isRetired: false,
        pieceCount: 2354,
        imageUrl: "https://m.media-amazon.com/images/I/81Tcn7OO7hL._AC_SL1500_.jpg"
      },
      {
        setNumber: "75313",
        name: "Star Wars AT-AT",
        theme: "Star Wars",
        retailPrice: 799.99,
        currentValue: 849.99,
        releaseYear: 2021,
        isRetired: true,
        pieceCount: 6785,
        imageUrl: "https://m.media-amazon.com/images/I/71EmOwtqcOL._AC_SL1500_.jpg"
      },
      {
        setNumber: "71043",
        name: "Hogwarts Castle",
        theme: "Harry Potter",
        retailPrice: 399.99,
        currentValue: 389.99,
        releaseYear: 2018,
        isRetired: true,
        pieceCount: 6020,
        imageUrl: "https://m.media-amazon.com/images/I/91mx7Hn8oAL._AC_SL1500_.jpg"
      }
    ];
    
    demoSets.forEach((set) => this.createLegoSet(set));
    
    // Add user collections
    const collections: InsertUserCollection[] = [
      {
        userId: 1,
        setId: 1,
        purchasePrice: 199.99,
        purchaseDate: new Date("2022-01-15"),
        condition: "New",
        forSale: true,
        askingPrice: 249.99,
        notes: "Original packaging"
      },
      {
        userId: 1,
        setId: 2,
        purchasePrice: 199.99,
        purchaseDate: new Date("2022-03-10"),
        condition: "New",
        forSale: false,
        askingPrice: null,
        notes: "Birthday gift"
      },
      {
        userId: 1,
        setId: 3,
        purchasePrice: 799.99,
        purchaseDate: new Date("2021-12-01"),
        condition: "New",
        forSale: false,
        askingPrice: null,
        notes: "Limited edition"
      },
      {
        userId: 1,
        setId: 4,
        purchasePrice: 399.99,
        purchaseDate: new Date("2020-06-20"),
        condition: "New",
        forSale: true,
        askingPrice: 389.99,
        notes: "Small damage to box"
      }
    ];
    
    collections.forEach((collection) => this.createUserCollection(collection));
    
    // Add market listings
    const listings: InsertMarketListing[] = [
      {
        collectionId: 1,
        userId: 1,
        setId: 1,
        price: 249.99,
        condition: "New",
        status: "active"
      },
      {
        collectionId: 4,
        userId: 1,
        setId: 4,
        price: 389.99,
        condition: "New",
        status: "active"
      }
    ];
    
    listings.forEach((listing) => this.createMarketListing(listing));
  }
}

export const storage = new MemStorage();
